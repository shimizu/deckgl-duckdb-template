// アップロードされたファイルを DuckDB の仮想 FS に登録し、テーブルを作成する。
// GeoJSON / FlatGeobuf は ST_Read（GDAL）、GeoParquet は read_parquet で読み込む。
import { getDb, getConnection, query } from './db'

// 文字列を SQL の安全な識別子に変換する（英数字とアンダースコアのみ）。
function sanitizeIdentifier(base) {
    let id = base.toLowerCase().replace(/[^a-z0-9_]/g, '_').replace(/^_+|_+$/g, '')
    if (!id) id = 'layer'
    if (/^[0-9]/.test(id)) id = `t_${id}`
    return id
}

// 既存テーブルと重複しない一意なテーブル名を生成する。
export async function uniqueTableName(base) {
    const existing = new Set(
        (await query("SELECT table_name FROM information_schema.tables WHERE table_schema='main';"))
            .map((r) => r.table_name)
    )
    const name = sanitizeIdentifier(base)
    if (!existing.has(name)) return name
    let i = 2
    while (existing.has(`${name}_${i}`)) i += 1
    return `${name}_${i}`
}

// テーブルのジオメトリ列（型 GEOMETRY）を検出する。
export async function findGeometryColumn(table) {
    const cols = await query(`PRAGMA table_info('${table}');`)
    const geom = cols.find((c) => String(c.type).toUpperCase() === 'GEOMETRY')
    return geom ? geom.name : null
}

// SQL 文字列リテラル用にシングルクオートをエスケープする。
function quote(name) {
    return `'${name.replace(/'/g, "''")}'`
}

// GeoParquet からテーブルを作成する。
// read_parquet は GeoParquet メタデータ付きなら geometry 列を GEOMETRY に自動デコードする。
// 自動デコードされない（WKB が BLOB のままの）場合は ST_GeomFromWKB で変換する。
async function createTableFromParquet(table, virtualName) {
    await query(`CREATE TABLE "${table}" AS SELECT * FROM read_parquet(${quote(virtualName)});`)
    if (await findGeometryColumn(table)) return // 既に GEOMETRY 型

    const cols = await query(`PRAGMA table_info('${table}');`)
    const blobs = cols.filter((c) => String(c.type).toUpperCase() === 'BLOB')
    const blob = blobs.find((c) => /^(geometry|geom|wkb)$/i.test(c.name)) ?? blobs[0]
    if (!blob) return // ジオメトリ列なし（呼び出し側でエラーにする）

    await query(
        `CREATE OR REPLACE TABLE "${table}" AS SELECT * EXCLUDE ("${blob.name}"), ` +
        `ST_GeomFromWKB("${blob.name}") AS geom FROM read_parquet(${quote(virtualName)});`
    )
}

// ファイルを読み込んでテーブルを作成する。
// 戻り値: { name, geomColumn, featureCount }
export async function loadFile(file) {
    const db = await getDb()
    await getConnection() // Spatial ロード済みを保証

    const ext = file.name.split('.').pop().toLowerCase()
    const virtualName = `upload_${Date.now()}_${file.name}`
    const buffer = new Uint8Array(await file.arrayBuffer())
    await db.registerFileBuffer(virtualName, buffer)

    const baseName = file.name.replace(/\.[^.]+$/, '')
    const table = await uniqueTableName(baseName)

    if (ext === 'parquet') {
        await createTableFromParquet(table, virtualName)
    } else {
        // .geojson / .json / .fgb など GDAL 対応形式
        await query(`CREATE TABLE "${table}" AS SELECT * FROM ST_Read(${quote(virtualName)});`)
    }

    const geomColumn = await findGeometryColumn(table)
    if (!geomColumn) {
        await query(`DROP TABLE IF EXISTS "${table}";`)
        throw new Error(`ジオメトリ列が見つかりませんでした: ${file.name}`)
    }

    const [{ cnt }] = await query(`SELECT count(*) AS cnt FROM "${table}";`)

    return { name: table, geomColumn, featureCount: Number(cnt) }
}

// 任意の SELECT 文の結果をテーブル化してレイヤー化できる形で返す。
// ジオメトリ列を含まない場合はエラーにする。
// 戻り値: { name, geomColumn, featureCount }
export async function loadSqlAsTable(sql, baseName = 'query') {
    await getConnection() // Spatial ロード済みを保証

    const trimmed = sql.trim().replace(/;\s*$/, '')
    if (!/^select|^with/i.test(trimmed)) {
        throw new Error('レイヤー化できるのは SELECT / WITH 文のみです')
    }

    const table = await uniqueTableName(baseName)
    await query(`CREATE TABLE "${table}" AS ${trimmed};`)

    const geomColumn = await findGeometryColumn(table)
    if (!geomColumn) {
        await query(`DROP TABLE IF EXISTS "${table}";`)
        throw new Error('結果にジオメトリ列（GEOMETRY 型）が含まれていません')
    }

    const [{ cnt }] = await query(`SELECT count(*) AS cnt FROM "${table}";`)
    return { name: table, geomColumn, featureCount: Number(cnt) }
}

// テーブルを削除する（レイヤー削除時に使用）。
export async function dropTable(table) {
    await query(`DROP TABLE IF EXISTS "${table}";`)
}
