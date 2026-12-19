import {createHash} from 'node:crypto'
import {put} from '@vercel/blob'

export async function POST(request) {
  let fields
  try {
    fields = await request.json()
  } catch {
    return Response.json({error: 'Enter a valid email address.'}, {status: 400})
  }

  const email = typeof fields?.email === 'string' ? fields.email.trim().toLowerCase() : ''
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return Response.json({error: 'Enter a valid email address.'}, {status: 400})
  }

  const platform = fields.platform ?? 'mac'
  if (platform !== 'mac' && platform !== 'windows') {
    return Response.json({error: 'Choose Mac or Windows.'}, {status: 400})
  }

  const key = createHash('sha256').update(email).digest('hex')
  try {
    await put(`${platform}-waitlist/${key}.json`, JSON.stringify({email}), {
      access: 'private',
      allowOverwrite: true,
      contentType: 'application/json',
    })
    return Response.json({ok: true})
  } catch {
    return Response.json({error: 'Couldn’t save your signup. Please try again.'}, {status: 503})
  }
}
