import { NextResponse } from 'next/server'
import { storageDelete, storageDownload, storageUpload } from '@/lib/server/supabase'
import { FIELD_PHOTO_FOLDER } from '@/lib/ula/rules'
import { getAuthenticatedUser } from '@/lib/server/auth'
import { mayOpenFile, ownerFolder, ownsFile } from '@/lib/server/file-links'

const MAX_BYTES = 15 * 1024 * 1024 // 15 MB

// Chat uploads are private to their owner and are served only by /api/ai/attachments.
const isPrivateChatPath = (p: string) => p.split('/').filter((s) => s && s !== '.')[0]?.toLowerCase() === 'ai-chat'

export async function POST(req: Request) {
  const user = await getAuthenticatedUser(req)
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    const formData = await req.formData()
    const file = formData.get('file')
    const folder = String(formData.get('folder') || '').replace(/[^a-zA-Z0-9/_-]/g, '')
    if (isPrivateChatPath(folder)) {
      return NextResponse.json({ error: 'Invalid folder.' }, { status: 400 })
    }
    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'No file provided.' }, { status: 400 })
    }
    if (file.size > MAX_BYTES) {
      return NextResponse.json({ error: 'File exceeds the 15 MB limit.' }, { status: 400 })
    }

    const sanitizedName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_')
    const prefix = folder ? `${folder.replace(/^\/+|\/+$/g, '')}/` : ''
    const storagePath = `${prefix}${ownerFolder(user)}/${Date.now()}_${crypto.randomUUID().slice(0, 8)}_${sanitizedName}`
    const buffer = await file.arrayBuffer()
    if (folder.split('/').includes(FIELD_PHOTO_FOLDER)) {
      // The app camera always produces a JPEG, so a screenshot or another file is refused by its content
      const head = new Uint8Array(buffer.slice(0, 3))
      if (formData.get('source') !== 'camera' || head[0] !== 0xff || head[1] !== 0xd8 || head[2] !== 0xff) {
        return NextResponse.json({ error: 'Site photos must be taken with the app camera.' }, { status: 400 })
      }
    }
    const res = await storageUpload(storagePath, buffer, file.type || 'application/octet-stream')

    if (res.error || !res.path) {
      return NextResponse.json(
        {
          error:
            res.error?.includes('Bucket not found') || res.status === 404
              ? 'Supabase Storage bucket "ula-files" does not exist yet. Create it in your Supabase dashboard under Storage.'
              : res.error || 'File upload failed.',
        },
        { status: res.status || 500 }
      )
    }

    return NextResponse.json({
      id: res.path,
      name: file.name,
      size: file.size,
      type: file.type || 'application/octet-stream',
      uploadedAt: new Date().toISOString(),
      url: `/api/files?path=${encodeURIComponent(res.path)}`,
    })
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'File upload failed.' }, { status: 500 })
  }
}

export async function GET(req: Request) {
  const user = await getAuthenticatedUser(req)
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const url = new URL(req.url)
  const storagePath = url.searchParams.get('path') || ''
  if (!storagePath || storagePath.includes('..') || isPrivateChatPath(storagePath)) {
    return NextResponse.json({ error: 'Invalid file path.' }, { status: 400 })
  }

  if (!mayOpenFile(user, storagePath, url.searchParams.get('sig'))) {
    return NextResponse.json({ error: 'Permission denied: this file belongs to a record you cannot open.' }, { status: 403 })
  }

  const res = await storageDownload(storagePath)
  if (res.error || !res.data) {
    return NextResponse.json({ error: res.error || 'File not found.' }, { status: res.status || 404 })
  }

  // An uploaded web page must never run as part of this site
  const inline = /^(image\/(png|jpe?g|webp|gif|heic|heif)|application\/pdf|video\/|audio\/)/i.test(res.contentType)
  return new NextResponse(res.data, {
    status: 200,
    headers: {
      'Content-Type': res.contentType,
      'Cache-Control': 'private, max-age=3600',
      Vary: 'Cookie',
      'X-Content-Type-Options': 'nosniff',
      ...(inline ? {} : { 'Content-Disposition': 'attachment' }),
    },
  })
}

export async function DELETE(req: Request) {
  const user = await getAuthenticatedUser(req)
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const url = new URL(req.url)
  const storagePath = url.searchParams.get('path') || ''
  if (!storagePath || storagePath.includes('..') || isPrivateChatPath(storagePath)) {
    return NextResponse.json({ error: 'Invalid file path.' }, { status: 400 })
  }

  if (!user.isAdmin && !ownsFile(user, storagePath)) {
    return NextResponse.json({ error: 'Permission denied: only the person who uploaded a file, or an administrator, can delete it.' }, { status: 403 })
  }

  const res = await storageDelete(storagePath)
  if (res.error) {
    return NextResponse.json({ error: res.error }, { status: 500 })
  }
  return NextResponse.json({ success: true })
}
