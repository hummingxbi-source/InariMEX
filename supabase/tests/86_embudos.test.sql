-- Parte C · hasta dónde llegan los que se registran (RNF-54, D-152). Hay datos de ejemplo en la base:
-- se mide cuánto cambia cada paso.
begin;
\ir _apoyo.psql
\ir _organizacion.psql
select plan(15);

create function pruebas.embudo(quien text, dias int default null) returns int[] language plpgsql as $$
declare r int[];
begin
  perform pruebas.entrar_como((select id from auth.users where email = 'fase0-admin@pgtap.test'), 'admin', 'aal2');
  select array_agg(v::int order by n) into r
    from jsonb_array_elements_text(public.embudos_admin(dias) -> quien) with ordinality t(v, n);
  perform pruebas.salir();
  return r;
end $$;
-- Cuánto subió cada paso, por ejemplo "1 1 0 0 0 0".
create function pruebas.cambio(antes int[], quien text, dias int default null) returns text language sql as $$
  select string_agg((d.v - antes[d.n])::text, ' ' order by d.n) from unnest(pruebas.embudo(quien, dias)) with ordinality d(v, n)
$$;

select pruebas.entrar_como(:'duena', 'empresa', 'aal2');
select is(pruebas.pista('select public.embudos_admin()'), 'sin_permiso', 'una empresa no los ve');
select pruebas.salir();
select pruebas.entrar_como(:'admin', 'admin', 'aal1');
select is(pruebas.pista('select public.embudos_admin()'), 'sin_permiso', 'pide segundo factor');
select pruebas.salir();
select ok(not has_function_privilege('anon', 'public.embudos_admin(int)', 'execute'), 'el visitante tampoco');

-- Candidatos ------------------------------------------------------------------------------------------
select pruebas.embudo('candidatos') as c, pruebas.embudo('candidatos', 30) as c30 \gset
select pruebas.crear_usuario('embudo-caro@pgtap.test', 'candidato') as caro \gset
update auth.users set email_confirmed_at = null where id = :'caro';
select is(pruebas.cambio(:'c', 'candidatos'), '1 0 0 0 0 0', 'creó su cuenta');
update auth.users set email_confirmed_at = now() where id = :'caro';
select is(pruebas.cambio(:'c', 'candidatos'), '1 1 0 0 0 0', 'confirmó su correo');
update public.perfiles set nombre = 'Caro Prueba' where id = :'caro';
insert into public.candidatos (perfil_id, municipio, sector, puesto_deseado, sin_experiencia, turnos, disponibilidad, traslado_min)
values (:'caro', 'Toluca', 'salud', 'Enfermera', true, '{matutino}', 'inmediata', 30);
insert into public.candidato_contacto (candidato_id, celular) values (:'caro', '5511112222');
select is(pruebas.cambio(:'c', 'candidatos'), '1 1 0 0 0 0', 'sin estudios, su CV no está completo');
insert into public.formaciones (candidato_id, grado, escuela, en_curso) values (:'caro', 'licenciatura', 'Escuela Pgtap', true);
select is(pruebas.cambio(:'c', 'candidatos'), '1 1 1 0 0 0', 'terminó su CV');
update public.perfiles set creado_en = now() - interval '40 days' where id = :'caro';
select is(pruebas.cambio(:'c30', 'candidatos', 30), '0 0 0 0 0 0', 'en 30 días no cuenta quien llegó antes');
update public.perfiles set estado = 'suspendido' where id = :'caro';
select is(pruebas.cambio(:'c', 'candidatos'), '0 0 0 0 0 0', 'una cuenta suspendida no cuenta');

-- Ana ya se había postulado con el CV a medias: cuenta en su paso y en los de antes.
select pruebas.embudo('candidatos') as c, pruebas.embudo('empresas') as e \gset
insert into public.postulacion_eventos (postulacion_id, de_estado, a_estado)
select id, 'en_revision', 'entrevista' from public.postulaciones where candidato_id = :'ana';
select is(pruebas.cambio(:'c', 'candidatos'), '0 0 0 0 1 0', 'llegó a entrevista');
select is(pruebas.cambio(:'e', 'empresas'), '0 0 0 0 1 0', 'y su empresa también');
insert into public.postulacion_eventos (postulacion_id, de_estado, a_estado)
select id, 'entrevista', 'contratado' from public.postulaciones where candidato_id = :'ana';
select is(pruebas.cambio(:'c', 'candidatos'), '0 0 0 0 1 1', 'la contrataron');

-- Empresas --------------------------------------------------------------------------------------------
select pruebas.embudo('empresas') as e \gset
insert into public.organizaciones (id, nombre_comercial, tipo, sector, municipio)
values ('f0000000-0000-4000-8000-000000000086', 'Embudo Pgtap', 'pyme', 'salud', 'Toluca');
select is(pruebas.cambio(:'e', 'empresas'), '1 0 0 0 0 0', 'registró su empresa');
update public.organizaciones set estado_verificacion = 'en_revision' where id = 'f0000000-0000-4000-8000-000000000086';
update public.organizaciones set estado_verificacion = 'verificada' where id = 'f0000000-0000-4000-8000-000000000086';
select is(pruebas.cambio(:'e', 'empresas'), '1 1 0 0 0 0', 'quedó verificada');
update public.organizaciones set estado_seguridad = 'suspendida' where id = 'f0000000-0000-4000-8000-000000000086';
select is(pruebas.cambio(:'e', 'empresas'), '0 0 0 0 0 0', 'suspendida no cuenta');
select * from finish();
rollback;
