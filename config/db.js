import mysql from 'mysql2/promise';
import dotenv from 'dotenv';

dotenv.config();

if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL is not defined in environment variables');
}

const pool = mysql.createPool({
    uri: process.env.DATABASE_URL,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    ssl: {
        rejectUnauthorized: false
    }
});

try {
    const connection = await pool.getConnection();
    console.log('Connected to database successfully.');
    connection.release();
} catch (error) {
    console.error('Database connection failed:', error.message);
    process.exit(1);
}

export default pool;