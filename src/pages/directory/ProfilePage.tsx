import { useState, useEffect } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { getUser, uploadAvatar, updateEmployee } from '@/lib/directory'
import { writeAudit } from '@/lib/audit'
import type { UserWithRelations } from '@/lib/directory'
import type { UserProfile } from '@/types'
import { ROLE_LABELS } from '@/types'

function UserAvatar({
  user,
  className = '',
}: {
  user: Pick<UserProfile, 'full_name' | 'avatar_url'>
  className?: string
}) {
  const initials = user.full_name
    .split(' ')
    .slice(0, 2)
    .map((n) => n[0] ?? '')
    .join('')
    .toUpperCase()

  if (user.avatar_url) {
    return <img src={user.avatar_url} alt={user.full_name} className={`object-cover ${className}`} />
  }
  return (
    <div className={`bg-primary/10 text-primary flex items-center justify-center font-bold ${className}`}>
      {initials}
    </div>
  )
}

export default function ProfilePage() {
  const { userId } = useParams<{ userId: string }>()
  const navigate = useNavigate()
  const { user: currentUser } = useAuth()

  const [profile, setProfile] = useState<UserWithRelations | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [avatarUploading, setAvatarUploading] = useState(false)

  const canManage = currentUser?.role === 'hr_admin' || currentUser?.role === 'super_admin'
  const isSelf = currentUser?.id === userId

  useEffect(() => {
    if (!userId) return
    setLoading(true)
    getUser(userId)
      .then(setProfile)
      .catch((e) => setError(e instanceof Error ? e.message : 'Failed to load profile'))
      .finally(() => setLoading(false))
  }, [userId])

  async function handleAvatarChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file || !userId || !profile) return
    setAvatarUploading(true)
    try {
      const url = await uploadAvatar(userId, file)
      await updateEmployee(userId, { avatar_url: url })
      setProfile((p) => (p ? { ...p, avatar_url: url } : p))
      await writeAudit({ action: 'profile.avatar_update', entityType: 'user', entityId: userId })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Avatar upload failed')
    } finally {
      setAvatarUploading(false)
    }
    e.target.value = ''
  }

  if (loading) {
    return (
      <div className="flex flex-1 items-center justify-center h-64">
        <span className="material-symbols-outlined animate-spin text-primary text-4xl">progress_activity</span>
      </div>
    )
  }

  if (error || !profile) {
    return (
      <div className="p-6 text-center text-on-surface-variant">
        <p>{error ?? 'Employee not found'}</p>
        <button
          onClick={() => navigate('/directory')}
          className="mt-4 text-primary text-sm hover:underline"
        >
          ← Back to Directory
        </button>
      </div>
    )
  }

  const hireDate = profile.hire_date
    ? new Date(profile.hire_date).toLocaleDateString('en-US', {
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      })
    : '—'

  return (
    <div className="flex-1 overflow-y-auto p-6 w-full max-w-[1440px] mx-auto">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-1 text-on-surface-variant mb-6 text-sm">
        <Link to="/directory" className="hover:text-primary transition-colors">
          Directory
        </Link>
        <span className="material-symbols-outlined text-base">chevron_right</span>
        <span className="font-semibold text-on-surface">{profile.full_name}</span>
      </nav>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Main profile card */}
        <div className="lg:col-span-8 bg-white rounded-xl border border-outline-variant p-6 flex flex-col sm:flex-row gap-6 items-start relative overflow-hidden">
          <div className="absolute top-0 right-0 w-64 h-64 bg-primary/5 rounded-bl-full -z-0 pointer-events-none" />

          {/* Avatar with upload */}
          <div className="relative z-10 shrink-0">
            <div className="w-24 h-24 sm:w-32 sm:h-32 rounded-full overflow-hidden border-4 border-white shadow-sm">
              <UserAvatar user={profile} className="w-full h-full text-2xl" />
            </div>
            {(canManage || isSelf) && (
              <label className="absolute bottom-0 right-0 w-8 h-8 bg-primary text-on-primary rounded-full flex items-center justify-center cursor-pointer hover:opacity-90 transition-opacity shadow-sm">
                {avatarUploading ? (
                  <span className="material-symbols-outlined animate-spin" style={{ fontSize: 16 }}>
                    progress_activity
                  </span>
                ) : (
                  <span className="material-symbols-outlined" style={{ fontSize: 16 }}>
                    photo_camera
                  </span>
                )}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={handleAvatarChange}
                />
              </label>
            )}
          </div>

          {/* Profile details */}
          <div className="flex-1 relative z-10 min-w-0">
            <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-4 mb-4">
              <div className="min-w-0">
                <h2 className="text-3xl font-bold text-on-surface truncate">{profile.full_name}</h2>
                <p className="text-base text-primary font-medium mt-0.5">{profile.position ?? '—'}</p>
                <p className="text-sm text-on-surface-variant mt-1">{profile.email}</p>
              </div>
              {canManage && (
                <button
                  onClick={() => navigate(`/hr-admin/employees/${profile.id}/edit`)}
                  className="flex items-center gap-1.5 px-4 py-2 border border-outline-variant text-primary rounded-lg text-sm font-medium hover:bg-surface-container-low transition-colors flex-shrink-0"
                >
                  <span className="material-symbols-outlined text-base">edit</span> Edit
                </button>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              <span
                className={`px-3 py-1 rounded text-xs font-semibold flex items-center gap-1 ${
                  profile.is_active
                    ? 'bg-green-50 text-green-700'
                    : 'bg-surface-container text-on-surface-variant'
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${profile.is_active ? 'bg-green-500' : 'bg-outline'}`}
                />
                {profile.is_active ? 'Active Employee' : 'Inactive'}
              </span>
              <span className="px-3 py-1 bg-surface-container text-on-surface-variant rounded text-xs font-semibold">
                {ROLE_LABELS[profile.role]}
              </span>
              {profile.department?.name && (
                <span className="px-3 py-1 bg-surface-container text-on-surface-variant rounded text-xs font-semibold">
                  {profile.department.name}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Quick info card */}
        <div className="lg:col-span-4 bg-white rounded-xl border border-outline-variant p-6 flex flex-col">
          <h3 className="text-lg font-semibold text-on-surface flex items-center gap-2 mb-4">
            <span className="material-symbols-outlined text-primary">badge</span>
            Employee Info
          </h3>
          <div className="space-y-3 flex-1">
            <div className="flex justify-between text-sm">
              <span className="text-on-surface-variant">Member since</span>
              <span className="font-medium text-on-surface">{hireDate}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-on-surface-variant">Role</span>
              <span className="font-medium text-on-surface">{ROLE_LABELS[profile.role]}</span>
            </div>
            {profile.department?.name && (
              <div className="flex justify-between text-sm">
                <span className="text-on-surface-variant">Department</span>
                <span className="font-medium text-on-surface">{profile.department.name}</span>
              </div>
            )}
          </div>
        </div>

        {/* Contact information */}
        <div className="lg:col-span-6 bg-white rounded-xl border border-outline-variant p-6">
          <h3 className="text-lg font-semibold text-on-surface mb-4 border-b border-outline-variant pb-2">
            Contact Information
          </h3>
          <div className="space-y-4">
            <div className="flex items-start gap-4">
              <div className="w-10 h-10 rounded-lg bg-surface-container flex items-center justify-center shrink-0 text-on-surface-variant">
                <span className="material-symbols-outlined">mail</span>
              </div>
              <div>
                <p className="text-xs font-semibold text-on-surface-variant uppercase tracking-wider mb-1">
                  Email Address
                </p>
                <a href={`mailto:${profile.email}`} className="text-sm text-primary hover:underline">
                  {profile.email}
                </a>
              </div>
            </div>

            {profile.phone && (
              <div className="flex items-start gap-4">
                <div className="w-10 h-10 rounded-lg bg-surface-container flex items-center justify-center shrink-0 text-on-surface-variant">
                  <span className="material-symbols-outlined">phone</span>
                </div>
                <div>
                  <p className="text-xs font-semibold text-on-surface-variant uppercase tracking-wider mb-1">
                    Phone Number
                  </p>
                  <a
                    href={`tel:${profile.phone}`}
                    className="text-sm text-on-surface hover:text-primary transition-colors"
                  >
                    {profile.phone}
                  </a>
                </div>
              </div>
            )}

            {!profile.phone && (
              <p className="text-sm text-on-surface-variant italic">No phone number on file</p>
            )}
          </div>
        </div>

        {/* Employment details */}
        <div className="lg:col-span-6 bg-white rounded-xl border border-outline-variant p-6">
          <h3 className="text-lg font-semibold text-on-surface mb-4 border-b border-outline-variant pb-2">
            Employment Details
          </h3>
          <div className="grid grid-cols-2 gap-y-4 gap-x-6">
            <div>
              <p className="text-xs font-semibold text-on-surface-variant uppercase tracking-wider mb-1">
                Department
              </p>
              <p className="text-sm text-on-surface">{profile.department?.name ?? '—'}</p>
            </div>
            <div>
              <p className="text-xs font-semibold text-on-surface-variant uppercase tracking-wider mb-1">
                Hire Date
              </p>
              <p className="text-sm text-on-surface">{hireDate}</p>
            </div>
            <div>
              <p className="text-xs font-semibold text-on-surface-variant uppercase tracking-wider mb-1">
                Position
              </p>
              <p className="text-sm text-on-surface">{profile.position ?? '—'}</p>
            </div>

            {profile.manager && (
              <div className="col-span-2">
                <p className="text-xs font-semibold text-on-surface-variant uppercase tracking-wider mb-2">
                  Manager
                </p>
                <div className="flex items-center gap-3 bg-surface-container-low p-3 rounded-lg border border-outline-variant/50">
                  <div className="w-8 h-8 rounded-full overflow-hidden bg-surface-variant shrink-0">
                    <UserAvatar user={profile.manager} className="w-full h-full text-sm" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-on-surface truncate">
                      {profile.manager.full_name}
                    </p>
                    <p className="text-xs text-on-surface-variant truncate">
                      {profile.manager.position ?? '—'}
                    </p>
                  </div>
                  <button
                    onClick={() => navigate(`/directory/${profile.manager!.id}`)}
                    className="text-primary p-1 hover:bg-surface-container rounded transition-colors flex-shrink-0"
                  >
                    <span className="material-symbols-outlined text-xl">arrow_forward</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
