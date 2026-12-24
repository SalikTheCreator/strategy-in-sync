import { createClient, type RealtimeChannel, type SupabaseClient } from '@supabase/supabase-js'
import type { RoleId, WorkspaceData, WorkspaceMember } from '../../types'
import type { AuthUser, RemoteState, SyncAdapter, WorkspaceInfo } from './types'

function clientFor(url: string, key: string): SupabaseClient {
  if (!url || !key) throw new Error('Add your Cloud Sync Project URL and Anon Key first.')
  return createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true } })
}

function asRole(value: string | undefined): RoleId {
  if (value === 'manager' || value === 'admin' || value === 'super_user' || value === 'employee') return value
  return 'employee'
}

function asWorkspaceRow(data: unknown): { id: string; name: string; invite_code?: string } | null {
  const row = Array.isArray(data) ? data[0] : data
  if (!row || typeof row !== 'object') return null
  const value = row as { id?: string; name?: string; invite_code?: string }
  if (!value.id) return null
  return { id: value.id, name: value.name?.trim() || 'Workspace', invite_code: value.invite_code }
}

export function createSupabaseAdapter(url: string, anonKey: string): SyncAdapter {
  const supabase = clientFor(url, anonKey)

  async function currentUser(): Promise<AuthUser> {
    const { data, error } = await supabase.auth.getUser()
    if (error || !data.user) throw new Error(error?.message || 'Sign in required.')
    return {
      id: data.user.id,
      email: data.user.email ?? '',
      displayName: (data.user.user_metadata?.display_name as string) || data.user.email?.split('@')[0] || 'Member',
    }
  }

  async function memberships(): Promise<WorkspaceInfo[]> {
    const user = await currentUser()
    const { data, error } = await supabase
      .from('workspace_members')
      .select('role, workspaces ( id, name )')
      .eq('user_id', user.id)
    if (error) throw new Error(error.message)
    const rows = await Promise.all(
      (data ?? []).map(async (row) => {
        const workspace = row.workspaces as unknown as { id: string; name: string } | null
        const role = asRole(row.role)
        let inviteCode: string | undefined
        if (workspace?.id && (role === 'admin' || role === 'super_user')) {
          const invite = await supabase.rpc('workspace_invite_code', { ws: workspace.id })
          if (!invite.error && typeof invite.data === 'string') inviteCode = invite.data
        }
        return {
          id: workspace?.id ?? '',
          name: workspace?.name ?? 'Workspace',
          inviteCode,
          role,
        }
      }),
    )
    return rows
  }

  return {
    mode: 'cloud',
    async health() {
      const response = await fetch(`${url.replace(/\/+$/, '')}/rest/v1/`, {
        headers: { apikey: anonKey, Authorization: `Bearer ${anonKey}` },
      })
      return response.ok || response.status === 404 || response.status === 401 || response.status === 200
    },
    async signUp(input) {
      const { data, error } = await supabase.auth.signUp({
        email: input.email,
        password: input.password,
        options: { data: { display_name: input.displayName } },
      })
      if (error) throw new Error(error.message)
      if (!data.session) {
        throw new Error('Check your email to confirm the account, then sign in.')
      }
      const token = data.session.access_token
      if (input.inviteCode) {
        const workspace = await this.joinWorkspace!(token, input.inviteCode, input.displayName, input.email)
        return { token, user: await currentUser(), workspace, role: workspace.role }
      }
      const workspace = await this.createWorkspace!(token, input.workspaceName || 'Workspace', input.displayName, input.email)
      return { token, user: await currentUser(), workspace, role: 'super_user' }
    },
    async signIn(email, password, displayName, extras) {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password })
      if (error || !data.session) throw new Error(error?.message || 'Could not sign in.')
      const nextName = displayName?.trim()
      if (nextName) {
        const { error: updateError } = await supabase.auth.updateUser({ data: { display_name: nextName } })
        if (updateError) throw new Error(updateError.message)
      }
      const user = await currentUser()
      if (nextName) user.displayName = nextName
      let workspaces = await memberships()
      if (workspaces.length === 0) {
        const memberName = nextName || user.displayName
        const inviteCode = extras?.inviteCode?.trim()
        const workspace = inviteCode
          ? await this.joinWorkspace!(data.session.access_token, inviteCode, memberName, user.email)
          : await this.createWorkspace!(
              data.session.access_token,
              extras?.workspaceName?.trim() || 'Workspace',
              memberName,
              user.email,
            )
        workspaces = [workspace]
      }
      const workspace = workspaces[0]
      if (workspace?.id) {
        if (nextName) {
          await this.updateDisplayName!(data.session.access_token, workspace.id, nextName)
          user.displayName = nextName
        } else {
          const { data: membership } = await supabase
            .from('workspace_members')
            .select('display_name')
            .eq('workspace_id', workspace.id)
            .eq('user_id', user.id)
            .maybeSingle()
          if (membership?.display_name) user.displayName = membership.display_name
        }
      }
      return {
        token: data.session.access_token,
        user,
        workspaces,
      }
    },
    async signOut() {
      await supabase.auth.signOut()
    },
    async me() {
      return { user: await currentUser(), workspaces: await memberships() }
    },
    async createWorkspace(_token, name, displayName, email) {
      const { data, error } = await supabase.rpc('create_workspace', {
        workspace_name: name,
        member_name: displayName,
        member_email: email,
      })
      if (error) throw new Error(error.message)
      const row = asWorkspaceRow(data)
      if (!row) throw new Error('Workspace was created, but no workspace details were returned.')
      return { id: row.id, name: row.name, inviteCode: row.invite_code, role: 'super_user' }
    },
    async joinWorkspace(_token, inviteCode, displayName, email) {
      const { data, error } = await supabase.rpc('join_workspace', {
        code: inviteCode,
        member_name: displayName,
        member_email: email,
      })
      if (error) throw new Error(error.message)
      const row = asWorkspaceRow(data)
      if (!row) throw new Error('Joined the workspace, but no workspace details were returned.')
      return { id: row.id, name: row.name, inviteCode: row.invite_code, role: 'employee' }
    },
    async listMembers(_token, workspaceId) {
      const { data, error } = await supabase
        .from('workspace_members')
        .select('user_id, email, display_name, role, joined_at')
        .eq('workspace_id', workspaceId)
      if (error) throw new Error(error.message)
      const members: WorkspaceMember[] = (data ?? []).map((row) => ({
        userId: row.user_id,
        email: row.email,
        displayName: row.display_name,
        role: asRole(row.role),
        joinedAt: Date.parse(row.joined_at) || Date.now(),
      }))
      const { data: workspace } = await supabase.from('workspaces').select('name').eq('id', workspaceId).maybeSingle()
      const invite = await supabase.rpc('workspace_invite_code', { ws: workspaceId })
      return {
        members,
        inviteCode: !invite.error && typeof invite.data === 'string' ? invite.data : undefined,
        workspaceName: workspace?.name,
      }
    },
    async renameWorkspace(_token, workspaceId, name) {
      const nextName = name.trim()
      if (!nextName) throw new Error('Enter a workspace name.')
      const rpc = await supabase.rpc('rename_workspace', { ws: workspaceId, workspace_name: nextName })
      const renamed = !rpc.error ? asWorkspaceRow(rpc.data) : null
      if (renamed) {
        return { id: renamed.id, name: renamed.name || nextName, inviteCode: renamed.invite_code }
      }
      const { data, error } = await supabase.from('workspaces').update({ name: nextName }).eq('id', workspaceId).select('id, name').maybeSingle()
      if (error || !data) throw new Error(rpc.error?.message || error?.message || 'Could not rename the workspace. Re-run supabase/schema.sql if this project was created earlier.')
      return { id: data.id, name: data.name || nextName }
    },
    async updateDisplayName(_token, workspaceId, displayName) {
      const nextName = displayName.trim()
      if (!nextName) throw new Error('Enter a display name.')
      const { error: authError } = await supabase.auth.updateUser({ data: { display_name: nextName } })
      if (authError) throw new Error(authError.message)
      const rpc = await supabase.rpc('update_own_display_name', { ws: workspaceId, member_name: nextName })
      if (!rpc.error) return
      const user = await currentUser()
      const { error } = await supabase
        .from('workspace_members')
        .update({ display_name: nextName })
        .eq('workspace_id', workspaceId)
        .eq('user_id', user.id)
      if (error) throw new Error(rpc.error?.message || error.message)
    },
    async setMemberRole(_token, workspaceId, userId, role) {
      const { error } = await supabase.from('workspace_members').update({ role }).eq('workspace_id', workspaceId).eq('user_id', userId)
      if (error) throw new Error(error.message)
    },
    async removeMember(_token, workspaceId, userId) {
      const { error } = await supabase.from('workspace_members').delete().eq('workspace_id', workspaceId).eq('user_id', userId)
      if (error) throw new Error(error.message)
    },
    async loadState(_token, workspaceId) {
      const { data, error } = await supabase
        .from('workspace_state')
        .select('revision, payload, updated_at, updated_by')
        .eq('workspace_id', workspaceId)
        .maybeSingle()
      if (error) throw new Error(error.message)
      return {
        revision: data?.revision ?? 0,
        updatedAt: data?.updated_at ? Date.parse(data.updated_at) : Date.now(),
        updatedBy: data?.updated_by ?? undefined,
        payload: (data?.payload ?? {}) as RemoteState['payload'],
      }
    },
    async saveState(_token, workspaceId, revision, payload: WorkspaceData) {
      const rpc = await supabase.rpc('save_workspace_state', {
        ws: workspaceId,
        expected_revision: revision,
        next_payload: payload,
      })
      if (!rpc.error && rpc.data) {
        const row = rpc.data as { revision: number; payload: RemoteState['payload']; updated_at: string; updated_by?: string }
        return {
          revision: row.revision,
          updatedAt: Date.parse(row.updated_at) || Date.now(),
          updatedBy: row.updated_by ?? undefined,
          payload: row.payload,
        }
      }
      const nextRevision = revision + 1
      const { data, error } = await supabase
        .from('workspace_state')
        .upsert({
          workspace_id: workspaceId,
          revision: nextRevision,
          payload,
          updated_at: new Date().toISOString(),
        })
        .select('revision, payload, updated_at, updated_by')
        .single()
      if (error) throw new Error(rpc.error?.message || error.message)
      return {
        revision: data.revision,
        updatedAt: Date.parse(data.updated_at) || Date.now(),
        updatedBy: data.updated_by ?? undefined,
        payload: data.payload as RemoteState['payload'],
      }
    },
    subscribe(_token, workspaceId, onEvent) {
      const channel: RealtimeChannel = supabase
        .channel(`workspace-${workspaceId}`)
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'workspace_state', filter: `workspace_id=eq.${workspaceId}` },
          (payload) => {
            const revision = (payload.new as { revision?: number } | null)?.revision
            onEvent({ type: 'state', revision })
          },
        )
        .subscribe()
      return () => {
        void supabase.removeChannel(channel)
      }
    },
  }
}

export async function supabaseHealth(url: string, key: string): Promise<boolean> {
  try {
    return Boolean(await createSupabaseAdapter(url, key).health?.())
  } catch {
    return false
  }
}
