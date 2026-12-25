import { redirect } from 'next/navigation'

/** Public registration is closed: accounts are created by an administrator in Users & Roles. */
export default function SignupPage() {
  redirect('/login')
}
