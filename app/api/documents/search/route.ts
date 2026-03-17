// app/api/documents/search/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { Pool } from 'pg';
import jwt from 'jsonwebtoken';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

interface TokenPayload {
  userId: number;
}

async function verifyToken(req: NextRequest): Promise<NextResponse | TokenPayload> {
  const authHeader = req.headers.get('authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const token = authHeader.split(' ')[1];

  try {
    return jwt.verify(token, process.env.JWT_SECRET || 'your-secret-key') as TokenPayload;
  } catch (error) {
    return NextResponse.json({ error: 'Invalid token' }, { status: 401 });
  }
}

export async function GET(req: NextRequest) {
  try {
    const tokenOrResponse = await verifyToken(req);
    if (tokenOrResponse instanceof NextResponse) {
      return tokenOrResponse;
    }
    const { userId } = tokenOrResponse;

    const searchParams = req.nextUrl.searchParams;
    const query = searchParams.get('q');
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '10');
    const offset = (page - 1) * limit;

    if (!query || query.trim() === '') {
      const result = await pool.query(
        `SELECT id, name, original_filename, file_size, mime_type, 
                upload_date, 
                LEFT(extracted_text, 200) as preview
         FROM documents
         WHERE user_id = $1
         ORDER BY upload_date DESC
         LIMIT $2 OFFSET $3`,
        [userId, limit, offset]
      );

      const countResult = await pool.query('SELECT COUNT(*) FROM documents WHERE user_id = $1', [userId]);

      return NextResponse.json({
        documents: result.rows,
        total: parseInt(countResult.rows[0].count),
        page,
        totalPages: Math.ceil(parseInt(countResult.rows[0].count) / limit)
      });
    }

    const orQuery = query.trim().split(/\s+/).join(' | ');

    const searchQuery = `
      SELECT 
        id, 
        name, 
        original_filename, 
        file_size, 
        mime_type, 
        upload_date,
        LEFT(extracted_text, 200) as preview,
        ts_rank(text_search_vector, websearch_to_tsquery('english', $1)) as or_rank,
        ts_rank(text_search_vector, plainto_tsquery('english', $6)) as and_rank,
        ts_rank(text_search_vector, phraseto_tsquery('english', $6)) as phrase_rank
      FROM documents
      WHERE user_id = $5 AND (text_search_vector @@ websearch_to_tsquery('english', $1)
         OR LOWER(name) LIKE LOWER($4)
         OR LOWER(original_filename) LIKE LOWER($4)
         OR LOWER(COALESCE(extracted_text, '')) LIKE LOWER($4))
      ORDER BY phrase_rank DESC NULLS LAST, and_rank DESC NULLS LAST, or_rank DESC NULLS LAST, upload_date DESC
      LIMIT $2 OFFSET $3
    `;

    const likePattern = `%${query}%`;
    const result = await pool.query(searchQuery, [orQuery, limit, offset, likePattern, userId, query]);

    const countQuery = `
      SELECT COUNT(*) 
      FROM documents
      WHERE user_id = $3 AND (text_search_vector @@ websearch_to_tsquery('english', $1)
         OR LOWER(name) LIKE LOWER($2)
         OR LOWER(original_filename) LIKE LOWER($2)
         OR LOWER(COALESCE(extracted_text, '')) LIKE LOWER($2))
    `;
    const countResult = await pool.query(countQuery, [orQuery, likePattern, userId]);

    return NextResponse.json({
      documents: result.rows,
      query,
      total: parseInt(countResult.rows[0].count),
      page,
      totalPages: Math.ceil(parseInt(countResult.rows[0].count) / limit)
    });

  } catch (error) {
    console.error('Search error:', error);
    return NextResponse.json(
      { error: 'Failed to search documents', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const tokenOrResponse = await verifyToken(req);
    if (tokenOrResponse instanceof NextResponse) {
      return tokenOrResponse;
    }
    const { userId } = tokenOrResponse;

    const { id } = await req.json();

    const result = await pool.query(
      'SELECT * FROM documents WHERE id = $1 AND user_id = $2',
      [id, userId]
    );

    if (result.rows.length === 0) {
      return NextResponse.json(
        { error: 'Document not found or you do not have permission to view it' },
        { status: 404 }
      );
    }

    return NextResponse.json({ document: result.rows[0] });

  } catch (error) {
    console.error('Fetch error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch document' },
      { status: 500 }
    );
  }
}