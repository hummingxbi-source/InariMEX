-- Parte C · puede_ver_perfil y lectura del CV por la empresa (ARQUITECTURA 6.1 y 6.4).
-- Decisión D-028 en docs/DECISIONES.md. Emmanuel como apoyo; Curiel revisa.
--
-- Matriz 6.1, renglón "Su CV y perfil": la empresa lee el CV si el candidato se postuló a su
-- vacante, aceptó su invitación, o es visible y la empresa tiene plan con base de talentos.
-- Esta versión cubre SOLO el primer caso. Las invitaciones y la base de talentos (RN-21, con plan y
-- límites en `config`) se agregan dentro de la función, sin tocar las políticas.
--
-- Reglas:
--   * Una postulación retirada ya no da acceso: si el candidato se va, la empresa deja de ver su CV.
--   * Descartado o contratado sí lo dan: la empresa necesita el historial de su proceso.
--   * La empresa solo LEE. Nada de esto le deja escribir en las tablas del candidato.
--   * El correo del candidato no está aquí (vive en auth.users). Lo da otra función cuando se haga
--     "Ver postulante" con contacto (RF-41, RN-06).

create function privado.puede_ver_perfil(p_empresa_id uuid, p_candidato_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_empresa_id is not null
     and p_candidato_id is not null
     and exists (
       select 1
         from public.postulaciones p
        where p.empresa_id = p_empresa_id
          and p.candidato_id = p_candidato_id
          and p.estado <> 'retirada'
     )
$$;

comment on function privado.puede_ver_perfil(uuid, uuid) is
  'Parte C. ¿La empresa puede leer el CV de este candidato? Hoy: se postuló a una de sus vacantes '
  'y no se retiró. Las políticas siempre la llaman con privado.mi_empresa(), nunca con un id del '
  'navegador.';

-- Atajo para las políticas: la empresa de la sesión. security definer para que puede_ver_perfil
-- no tenga que darse a authenticated (con ella cualquiera podría preguntar por otra empresa).
create function privado.mi_empresa_ve(p_candidato_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select privado.rol_actual() = 'empresa'
     and privado.puede_ver_perfil(privado.mi_empresa(), p_candidato_id)
$$;

-- El primer tramo de la ruta de una foto como uuid, o nulo si no lo es (sin lanzar error).
create function privado.uuid_o_nulo(p_texto text)
returns uuid
language sql
immutable
set search_path = ''
as $$
  select case
    when p_texto ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then p_texto::uuid
  end
$$;

---------------------------------------------------------------------------------------------------
-- Políticas de solo lectura en las tablas del CV (A) y en perfiles (C, solo el nombre se usa).
---------------------------------------------------------------------------------------------------
create policy "candidatos: la empresa lee a quien se postuló"
on public.candidatos for select to authenticated
using ((select privado.mi_empresa_ve(perfil_id)));

create policy "experiencias: la empresa lee las de quien se postuló"
on public.experiencias for select to authenticated
using ((select privado.mi_empresa_ve(candidato_id)));

create policy "formaciones: la empresa lee las de quien se postuló"
on public.formaciones for select to authenticated
using ((select privado.mi_empresa_ve(candidato_id)));

create policy "certificaciones: la empresa lee las de quien se postuló"
on public.certificaciones for select to authenticated
using ((select privado.mi_empresa_ve(candidato_id)));

create policy "perfiles: la empresa lee el de quien se postuló"
on public.perfiles for select to authenticated
using ((select privado.mi_empresa_ve(id)));

-- La foto: el nombre del objeto es "<id del candidato>/foto.webp|jpg" (ruta_foto_valida).
create policy "fotos-candidatos: la empresa lee la de quien se postuló"
on storage.objects for select to authenticated
using (
  bucket_id = 'fotos-candidatos'
  and privado.ruta_foto_valida(
    privado.uuid_o_nulo(split_part(name, '/', 1)),
    name
  )
  and (select privado.mi_empresa_ve(privado.uuid_o_nulo(split_part(name, '/', 1))))
);

---------------------------------------------------------------------------------------------------
-- Cierre: solo las funciones de esta migración.
---------------------------------------------------------------------------------------------------
revoke all on function
  privado.puede_ver_perfil(uuid, uuid), privado.mi_empresa_ve(uuid), privado.uuid_o_nulo(text)
  from public, anon, authenticated, service_role;
-- Las políticas corren con los permisos de quien consulta: necesitan estas dos.
-- puede_ver_perfil no se da a nadie: solo la llama mi_empresa_ve (y después, otras funciones de C).
grant execute on function privado.mi_empresa_ve(uuid), privado.uuid_o_nulo(text) to authenticated;
