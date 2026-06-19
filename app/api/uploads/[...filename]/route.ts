import { NextRequest, NextResponse } from 'next/server'
import { readFile } from 'fs/promises'
import { join } from 'path'
import { existsSync } from 'fs'

// Safely resolve the path for both Local and Production
const UPLOAD_DIR =
  process.env.NODE_ENV === 'production'
    ? join(process.cwd(), 'uploads')
    : join(process.cwd(), process.env.STORAGE_PATH || 'uploads')

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ filename: string[] }> },
) {
  try {
    const { filename } = await params
    const fileName = filename.join('/')
    const filePath = join(UPLOAD_DIR, fileName)

    // Security check: prevent directory traversal attacks
    if (!filePath.startsWith(UPLOAD_DIR)) {
      return new NextResponse('Forbidden', { status: 403 })
    }

    if (!existsSync(filePath)) {
      return new NextResponse('File not found', { status: 404 })
    }

    const fileBuffer = await readFile(filePath)
    const body = new Uint8Array(fileBuffer)

    const ext = fileName.split('.').pop()?.toLowerCase()
    let contentType = 'application/octet-stream'
    if (ext === 'jpg' || ext === 'jpeg') contentType = 'image/jpeg'
    else if (ext === 'png') contentType = 'image/png'
    else if (ext === 'webp') contentType = 'image/webp'
    else if (ext === 'gif') contentType = 'image/gif'

    return new NextResponse(body, {
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    })
  } catch (error) {
    console.error('Error serving file:', error)
    return new NextResponse('Internal Server Error', { status: 500 })
  }
}
