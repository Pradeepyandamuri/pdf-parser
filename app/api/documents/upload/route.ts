// app/api/documents/upload/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { Pool } from 'pg';
import { createWorker } from 'tesseract.js';
import { writeFile, mkdir } from 'fs/promises';
import path from 'path';
import { existsSync } from 'fs';
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import jwt from 'jsonwebtoken';

// Use lazy initialization for the pool to ensure environment variables are loaded
let pool: Pool | null = null;
const getPool = () => {
  if (!pool) {
    pool = new Pool({ connectionString: process.env.DATABASE_URL });
  }
  return pool;
};

interface TokenPayload {
  userId: number;
}

export async function POST(req: NextRequest) {
  try {
    if (!process.env.DATABASE_URL) {
      throw new Error('DATABASE_URL is not defined in environment variables');
    }

    const authHeader = req.headers.get('authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const token = authHeader.split(' ')[1];

    let decoded: TokenPayload;
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET || 'your-secret-key') as TokenPayload;
    } catch (error) {
      return NextResponse.json({ error: 'Invalid token' }, { status: 401 });
    }

    const userId = decoded.userId;

    const formData = await req.formData();
    const file = formData.get('file') as File;
    
    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 });
    }

    // Validate file type (PDF or images)
    const allowedTypes = ['application/pdf', 'image/png', 'image/jpeg', 'image/jpg'];
    if (!allowedTypes.includes(file.type)) {
      return NextResponse.json({ error: 'Invalid file type' }, { status: 400 });
    }

    // Create uploads directory if it doesn't exist
    const uploadsDir = path.join(process.cwd(), 'uploads');
    if (!existsSync(uploadsDir)) {
      await mkdir(uploadsDir, { recursive: true });
    }

    // Save file
    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);
    const filename = `${Date.now()}-${file.name}`;
    const filepath = path.join(uploadsDir, filename);
    await writeFile(filepath, buffer);

    // Extract text using OCR
    let extractedText = '';
    
    if (file.type.startsWith('image/')) {
      const worker = await createWorker('eng');
      const { data: { text } } = await worker.recognize(buffer);
      extractedText = text;
      await worker.terminate();
    } else if (file.type === 'application/pdf') {
      try {
        const uint8Array = new Uint8Array(buffer);
        const loadingTask = pdfjsLib.getDocument({
          data: uint8Array,
          standardFontDataUrl: path.join(process.cwd(), 'node_modules/pdfjs-dist/standard_fonts/'),
        });
        const pdf = await loadingTask.promise;
        const textPromises = [];
        for (let i = 1; i <= pdf.numPages; i++) {
          textPromises.push(
            pdf.getPage(i).then(page => 
              page.getTextContent().then(textContent => 
                textContent.items.map((item: any) => item.str).join(' ')
              )
            )
          );
        }
        const pagesText = await Promise.all(textPromises);
        extractedText = pagesText.join('\n\n');
      } catch (pdfError) {
        console.error('PDF parsing error:', pdfError);
        extractedText = 'Error extracting text from PDF';
      }
    }

    // Store in database
    const query = `
      INSERT INTO documents (name, original_filename, file_path, file_size, mime_type, extracted_text, user_id)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING *
    `;
    
    const result = await getPool().query(query, [
      file.name,
      file.name,
      filepath,
      file.size,
      file.type,
      extractedText,
      userId,
    ]);

    return NextResponse.json({
      success: true,
      document: result.rows[0]
    });

  } catch (error: any) {
    console.error('Upload error:', error);
    return NextResponse.json(
      { error: `Failed to upload document: ${error.message}` },
      { status: 500 }
    );
  }
}