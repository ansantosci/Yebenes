import { withSupabase } from 'npm:@supabase/server@^1'

function roleCode(row: any) {
  return Array.isArray(row?.roles) ? row.roles[0]?.codigo : row?.roles?.codigo
}

function isCurrent(row: any, today: string) {
  return row?.activo !== false && (!row?.fecha_desde || row.fecha_desde <= today) && (!row?.fecha_hasta || row.fecha_hasta >= today)
}

async function findAuthUserByEmail(admin: any, email: string) {
  let page = 1
  while (page <= 10) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 })
    if (error) throw error
    const users = data?.users || []
    const found = users.find((u: any) => String(u.email || '').trim().toLowerCase() === email)
    if (found) return found
    if (users.length < 1000) break
    page += 1
  }
  return null
}

async function activeCapabilities(supabase: any) {
  const { data, error } = await supabase.rpc('mis_capacidades')
  if (error) throw error
  return new Set((data || []).map((row: any) => String(row?.capacidad_codigo || '')).filter(Boolean))
}

// Equivalente a /^[^\s@]+@[^\s@]+\.[^\s@]+$/ sin backtracking superlineal.
function isValidContactEmail(email: string): boolean {
  const parts = email.split('@')
  if (parts.length !== 2 || parts[0].length === 0 || /\s/.test(email)) return false
  const domain = parts[1]
  const dot = domain.indexOf('.', 1)
  return dot >= 1 && dot < domain.length - 1
}

export default {
  fetch: withSupabase({ auth: 'user' }, async (req, ctx) => {
    try {
      if (req.method !== 'POST') return Response.json({ error: 'Método no permitido' }, { status: 405 })
      const body = await req.json().catch(() => ({}))
      const action = String(body?.action || '')
      const callerId = String((ctx.userClaims as any)?.id || (ctx.userClaims as any)?.sub || '')
      if (!callerId) return Response.json({ error: 'Sesión no válida' }, { status: 401 })

      if (action === 'change_own_password') {
        const newPassword = String(body?.new_password || '')
        if (newPassword.length < 8) return Response.json({ error: 'La contraseña debe tener al menos 8 caracteres' }, { status: 400 })
        const { data: authData, error: authError } = await ctx.supabaseAdmin.auth.admin.getUserById(callerId)
        if (authError || !authData?.user) return Response.json({ error: 'No se ha localizado la cuenta' }, { status: 404 })
        const appMetadata = {
          ...(authData.user.app_metadata || {}),
          must_change_password: false,
          password_changed_at: new Date().toISOString(),
        }
        const { error } = await ctx.supabaseAdmin.auth.admin.updateUserById(callerId, {
          password: newPassword,
          app_metadata: appMetadata,
        })
        if (error) throw error
        return Response.json({ ok: true })
      }

      const today = new Date().toISOString().slice(0, 10)

      const { data: callerPerson, error: callerPersonError } = await ctx.supabaseAdmin
        .from('personas').select('id').eq('auth_user_id', callerId).maybeSingle()
      if (callerPersonError || !callerPerson) return Response.json({ error: 'No se ha localizado la Persona de la sesión' }, { status: 403 })

      if (action === 'change_person_email') {
        const personaId = String(body?.persona_id || callerPerson.id)
        const newEmail = String(body?.new_email || '').trim().toLowerCase()
        if (!isValidContactEmail(newEmail)) {
          return Response.json({ error: 'Indica un correo electrónico válido' }, { status: 400 })
        }

        const callerCapabilities = await activeCapabilities(ctx.supabase)
        let authorized = personaId === callerPerson.id || callerCapabilities.has('people.manage')

        if (!authorized) {
          const { data: player, error: playerError } = await ctx.supabaseAdmin
            .from('jugadores').select('id').eq('persona_id', personaId).maybeSingle()
          if (playerError) throw playerError
          if (player?.id) {
            const { data: rep, error: repError } = await ctx.supabaseAdmin
              .from('representaciones_jugador')
              .select('id')
              .eq('jugador_id', player.id)
              .eq('representante_persona_id', callerPerson.id)
              .lte('fecha_desde', today)
              .or(`fecha_hasta.is.null,fecha_hasta.gte.${today}`)
              .limit(1)
            if (repError) throw repError
            authorized = Boolean(rep?.length)
          }
        }
        if (!authorized) return Response.json({ error: 'No autorizado para cambiar el correo de esta Persona' }, { status: 403 })

        const { data: target, error: targetError } = await ctx.supabaseAdmin
          .from('personas').select('id,auth_user_id,email_contacto').eq('id', personaId).maybeSingle()
        if (targetError || !target) return Response.json({ error: 'Persona no encontrada' }, { status: 404 })
        const oldEmail = String(target.email_contacto || '').trim().toLowerCase()

        const { data: duplicates, error: duplicateError } = await ctx.supabaseAdmin
          .from('personas').select('id,auth_user_id,email_contacto').ilike('email_contacto', newEmail).neq('id', personaId).limit(1)
        if (duplicateError) throw duplicateError
        if (duplicates?.length) return Response.json({ error: 'Ese correo ya pertenece a otra Persona' }, { status: 409 })

        const existingAuth = await findAuthUserByEmail(ctx.supabaseAdmin, newEmail)
        if (existingAuth && existingAuth.id !== target.auth_user_id) {
          return Response.json({ error: 'Ese correo ya pertenece a otra cuenta de acceso' }, { status: 409 })
        }

        // A linked mailbox belongs to the account holder. Do not have the
        // administrative API mark ownership of a different address as verified.
        if (target.auth_user_id) {
          if (target.auth_user_id !== callerId) {
            return Response.json({ error: 'El titular de la cuenta debe verificar personalmente el nuevo correo' }, { status: 409 })
          }
          if (oldEmail === newEmail) {
            return Response.json({ ok: true, email: oldEmail, unchanged: true })
          }
          const { error: emailRequestError } = await ctx.supabase.auth.updateUser({ email: newEmail })
          if (emailRequestError) throw emailRequestError
          // Contact email is updated by reg_people_sincronizar_email_verificado_v1
          // only after Auth has confirmed the new mailbox on a subsequent login.
          return Response.json({ ok: true, email: oldEmail, pending_email_confirmation: true })
        }

        if (oldEmail !== newEmail) {
          const { error: personUpdateError } = await ctx.supabaseAdmin
            .from('personas').update({ email_contacto: newEmail, updated_at: new Date().toISOString() }).eq('id', personaId)
          if (personUpdateError) throw personUpdateError

          try {
            await ctx.supabaseAdmin.from('auditoria').insert({
              entidad: 'persona', entidad_id: personaId, accion: 'cambio_email', actor_auth_user_id: callerId,
              datos_nuevos: { email_anterior: oldEmail || null, email_nuevo: newEmail },
            })
          } catch (_) {}
        }

        return Response.json({ ok: true, email: newEmail, auth_updated: false, unchanged: oldEmail === newEmail })
      }

      if (!['create_internal_user', 'invite_internal_user', 'invite_coach_user', 'get_internal_access_state', 'resend_internal_invitation'].includes(action)) {
        return Response.json({ error: 'Acción no reconocida' }, { status: 400 })
      }

      const callerCapabilities = await activeCapabilities(ctx.supabase)
      if (action === 'invite_coach_user') {
        if (!callerCapabilities.has('coaches.manage')) return Response.json({ error: 'No tienes permiso para gestionar accesos de entrenadores' }, { status: 403 })
      } else if (!callerCapabilities.has('people.manage')) {
        return Response.json({ error: 'No tienes permiso para gestionar accesos internos' }, { status: 403 })
      }

      const personaId = String(body?.persona_id || '')
      if (!personaId) return Response.json({ error: 'Falta persona_id' }, { status: 400 })
      const redirectTo = String(body?.redirect_to || '').trim() || undefined

      const { data: person, error: personError } = await ctx.supabaseAdmin
        .from('personas')
        .select('id,auth_user_id,nombre,primer_apellido,segundo_apellido,email_contacto,activo')
        .eq('id', personaId).maybeSingle()
      if (personError || !person) return Response.json({ error: 'Persona no encontrada' }, { status: 404 })
      if (person.activo === false) return Response.json({ error: 'La Persona está inactiva' }, { status: 409 })

      const email = String(person.email_contacto || '').trim().toLowerCase()
      if (!email) return Response.json({ error: 'La Persona no tiene correo electrónico' }, { status: 400 })
      // TEST-S contains synthetic addresses such as entrenador08@test.invalid.
      // Never attempt external delivery to domains deliberately reserved for testing.
      const testOnlyMailbox = /\.(?:invalid|test|example|localhost)$/.test(email.split('@')[1] || '') ||
        ['example.com','example.net','example.org'].includes(email.split('@')[1] || '')
      if (testOnlyMailbox && ['invite_internal_user','invite_coach_user','create_internal_user','resend_internal_invitation'].includes(action)) {
        return Response.json({ code: 'REG_PEOPLE_SYNTHETIC_EMAIL', error: 'Esta Persona utiliza un correo sintético de pruebas. No se puede entregar una invitación real a ese dominio. Usa una cuenta de prueba con un correo operativo o verifica primero el correo autorizado.' }, { status: 422 })
      }

      if (action === 'get_internal_access_state') {
        if (!person.auth_user_id) return Response.json({ ok: true, linked: false, email, confirmed: false })
        const { data: authData, error: authError } = await ctx.supabaseAdmin.auth.admin.getUserById(person.auth_user_id)
        if (authError || !authData?.user) return Response.json({ error: 'No se ha localizado la cuenta Auth vinculada' }, { status: 404 })
        const u: any = authData.user
        return Response.json({
          ok: true,
          linked: true,
          user_id: u.id,
          email: u.email || email,
          confirmed: Boolean(u.email_confirmed_at || u.confirmed_at),
          email_confirmed_at: u.email_confirmed_at || null,
          invited_at: u.invited_at || null,
          confirmation_sent_at: u.confirmation_sent_at || null,
          last_sign_in_at: u.last_sign_in_at || null,
        })
      }

      const { data: accessRows, error: accessError } = await ctx.supabaseAdmin
        .from('persona_roles')
        .select('activo,fecha_desde,fecha_hasta,roles!inner(codigo)')
        .eq('persona_id', personaId)
      if (accessError) throw accessError
      const internalRoles = (accessRows || [])
        .filter((row: any) => ['administrador', 'club', 'entrenador'].includes(roleCode(row)) && isCurrent(row, today))
        .map((row: any) => roleCode(row))
      if (!internalRoles.length) return Response.json({ error: 'Asigna al menos un perfil interno: Administrador, Club o Entrenador' }, { status: 409 })
      if (action === 'invite_coach_user' && !internalRoles.includes('entrenador')) return Response.json({ error: 'La Persona no tiene perfil Entrenador activo' }, { status: 409 })

      if (internalRoles.includes('entrenador')) {
        const { data: child, error: childError } = await ctx.supabaseAdmin
          .from('personas').select('fecha_nacimiento').eq('id', personaId).maybeSingle()
        if (childError) throw childError
        const adultLimit = new Date()
        adultLimit.setUTCFullYear(adultLimit.getUTCFullYear() - 18)
        if (!child?.fecha_nacimiento) return Response.json({ error: 'La Persona necesita fecha de nacimiento para autorizar el acceso' }, { status: 409 })
        if (child.fecha_nacimiento > adultLimit.toISOString().slice(0, 10)) {
          const { data: player, error: playerError } = await ctx.supabaseAdmin
            .from('jugadores').select('id').eq('persona_id', personaId).eq('activo', true).maybeSingle()
          if (playerError) throw playerError
          if (!player) return Response.json({ error: 'El entrenador menor debe mantener una ficha de jugador' }, { status: 409 })
          const { data: representatives, error: repError } = await ctx.supabaseAdmin
            .from('representaciones_jugador').select('representante_persona_id')
            .eq('jugador_id', player.id).lte('fecha_desde', today)
            .or(`fecha_hasta.is.null,fecha_hasta.gte.${today}`)
          if (repError) throw repError
          if (!representatives?.length) return Response.json({ error: 'Falta representante legal vigente' }, { status: 409 })
          const guardianIds = representatives.map((r: any) => r.representante_persona_id)
          const { data: guardians, error: guardiansError } = await ctx.supabaseAdmin
            .from('personas').select('auth_user_id,email_contacto').in('id', guardianIds)
          if (guardiansError) throw guardiansError
          if ((guardians || []).some((g: any) => String(g.email_contacto || '').trim().toLowerCase() === email)) {
            return Response.json({ error: 'El entrenador menor necesita un correo propio distinto al del representante' }, { status: 409 })
          }
          for (const guardian of guardians || []) {
            if (!guardian.auth_user_id) continue
            const { data: guardianAccount, error: accountError } = await ctx.supabaseAdmin.auth.admin.getUserById(guardian.auth_user_id)
            if (accountError) throw accountError
            if (String(guardianAccount?.user?.email || '').trim().toLowerCase() === email) {
              return Response.json({ error: 'El correo del menor no puede pertenecer a la cuenta Auth de su representante' }, { status: 409 })
            }
          }
          // Existing authorized admin RPC creates/refreshes the minor consent
          // request on the *existing* Person. Invitation does not grant roster access.
          const { error: consentError } = await ctx.supabase.rpc('solicitar_autorizacion_entrenador_menor', { p_persona_id: personaId })
          if (consentError) throw consentError
        }
      }

      if (action === 'resend_internal_invitation') {
        if (!person.auth_user_id) return Response.json({ error: 'La Persona todavía no tiene una cuenta Auth vinculada' }, { status: 409 })
        const { data: authData, error: authError } = await ctx.supabaseAdmin.auth.admin.getUserById(person.auth_user_id)
        if (authError || !authData?.user) return Response.json({ error: 'No se ha localizado la cuenta Auth vinculada' }, { status: 404 })
        const u: any = authData.user
        if (String(u.email || '').trim().toLowerCase() !== email) return Response.json({ error: 'El correo de la Persona no coincide con el de su cuenta Auth' }, { status: 409 })
        if (u.email_confirmed_at || u.confirmed_at) return Response.json({ error: 'La cuenta ya está activada. No necesita un nuevo enlace de activación.' }, { status: 409 })
        const { error: metaError } = await ctx.supabaseAdmin.auth.admin.updateUserById(u.id, {
          app_metadata: { ...(u.app_metadata || {}), must_change_password: true, account_origin: 'club_admin_invite' },
        })
        if (metaError) throw metaError
        const { error: resetError } = await ctx.supabaseAdmin.auth.resetPasswordForEmail(email, { redirectTo })
        if (resetError) throw resetError
        return Response.json({ ok: true, user_id: u.id, email, activation_sent: true, delivery: 'recovery' })
      }

      if (person.auth_user_id) return Response.json({ ok: true, linked: true, user_id: person.auth_user_id, email: person.email_contacto, already_linked: true })

      const displayName = [person.nombre, person.primer_apellido, person.segundo_apellido].filter(Boolean).join(' ')
      let user: any = await findAuthUserByEmail(ctx.supabaseAdmin, email)
      let invitationSent = false

      if (!user) {
        const { data: invited, error: inviteError } = await ctx.supabaseAdmin.auth.admin.inviteUserByEmail(email, {
          data: { display_name: displayName, person_id: person.id, account_origin: 'club_admin' },
          redirectTo,
        })
        if (inviteError) throw inviteError
        user = invited?.user
        invitationSent = true
        if (user?.id) {
          await ctx.supabaseAdmin.auth.admin.updateUserById(user.id, {
            app_metadata: { ...(user.app_metadata || {}), must_change_password: true, account_origin: 'club_admin_invite' },
          })
        }
      }

      if (!user?.id) throw new Error('Supabase no devolvió el identificador de la cuenta')

      const { data: owner, error: ownerError } = await ctx.supabaseAdmin
        .from('personas').select('id').eq('auth_user_id', user.id).maybeSingle()
      if (ownerError) throw ownerError
      if (owner && owner.id !== person.id) {
        return Response.json({ error: 'Ese correo ya está vinculado a otra Persona. Revisa las identidades antes de continuar.' }, { status: 409 })
      }

      const { data: updated, error: updateError } = await ctx.supabaseAdmin
        .from('personas').update({ auth_user_id: user.id }).eq('id', person.id).is('auth_user_id', null).select('id').maybeSingle()
      if (updateError || (!updated && !owner)) throw updateError || new Error('No se ha podido vincular la cuenta a la Persona')

      return Response.json({
        ok: true,
        user_id: user.id,
        email,
        invitation_sent: invitationSent,
        linked_existing_account: !invitationSent,
        roles: internalRoles,
      })
    } catch (error) {
      console.error('gestionar-acceso', error)
      return Response.json({ error: error instanceof Error ? error.message : String(error) }, { status: 500 })
    }
  }),
}
