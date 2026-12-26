import mysql from 'mysql2/promise';

export const dbConfig = {
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASS,
  charset: 'utf8mb4',
  // MySQL 8 default auth (caching_sha2_password) needs this without SSL.
  allowPublicKeyRetrieval: true,
  decimalNumbers: true, // ratings.stars is DECIMAL: return it as a number, not a string
};

export const pool = mysql.createPool({ ...dbConfig, database: process.env.DB_NAME });

export async function query(sql, params = []) {
  const [rows] = await pool.query(sql, params);
  return rows;
}
