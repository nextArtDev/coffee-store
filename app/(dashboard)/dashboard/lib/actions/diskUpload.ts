'use server'

import prisma from '@/lib/prisma'
import { writeFile, unlink, mkdir } from 'fs/promises'
import { join } from 'path'
import { randomUUID } from 'crypto'
import { existsSync } from 'fs'

// process.cwd() will be /app on Liara
// Safely resolve the path for both Local and Production
const UPLOAD_DIR =
  process.env.NODE_ENV === 'production'
    ? join(process.cwd(), 'uploads') // On Liara, this resolves to /app/uploads
    : join(process.cwd(), process.env.STORAGE_PATH || 'uploads') // Locally, resolves to /your-project/uploads

async function ensureDirExists(dir: string) {
  if (!existsSync(dir)) {
    await mkdir(dir, { recursive: true })
  }
}

export async function uploadFile(file: Buffer, fileName: string) {
  if (!file || !fileName) return null

  try {
    // Moved inside try/catch so permission errors are caught and logged properly
    await ensureDirExists(UPLOAD_DIR)

    const validFileName = getValidFileName(fileName)
    const uniqueName = `${validFileName}-${randomUUID()}.jpg`
    const filePath = join(UPLOAD_DIR, uniqueName)

    const url = `/api/uploads/${uniqueName}`

    await writeFile(filePath, file)

    const prismaUpload = await prisma.image.create({
      data: {
        key: uniqueName,
        url,
      },
    })

    if (!prismaUpload) return
    return {
      imageId: prismaUpload.id,
      imageKey: prismaUpload.key,
      imageUrl: prismaUpload.url,
    }
  } catch (error) {
    console.error('Upload error:', error)
    throw error
  }
}

export async function deleteFile(key: string) {
  const filePath = join(UPLOAD_DIR, key)

  try {
    // Check if file exists before deleting to avoid errors
    if (existsSync(filePath)) {
      await unlink(filePath)
    }

    await prisma.image.deleteMany({
      where: { key },
    })

    return { success: true }
  } catch (error) {
    console.error('Delete error:', error)
    throw error
  }
}

// Function to sanitize file names
function sanitizeFileName(fileName: string): string {
  return fileName.replace(/[<>:"/\\|?*]/g, '_').trim()
}

// Function to ensure proper length
function getValidFileName(fileName: string, maxLength: number = 10): string {
  const sanitized = sanitizeFileName(fileName)
  if (sanitized.length > maxLength) {
    return sanitized.substring(0, maxLength)
  }
  return sanitized
}
