// DuckDB テーブルのジオメトリを GeoJSON FeatureCollection に変換し、
// あわせて自動ズーム用のバウンディングボックスを取得する。
import { query } from './db'

// テーブルを FeatureCollection に変換する。
// 戻り値: { featureCollection, bounds }
//   bounds: [[minX, minY], [maxX, maxY]]（データが空なら null）
export async function tableToGeoJSON(table, geomColumn) {
    const g = `"${geomColumn}"`

    const rows = await query(
        `SELECT ST_AsGeoJSON(${g}) AS __geometry, * EXCLUDE (${g}) FROM "${table}";`
    )

    const features = []
    for (const row of rows) {
        const { __geometry, ...properties } = row
        if (!__geometry) continue
        features.push({
            type: 'Feature',
            geometry: JSON.parse(__geometry),
            properties,
        })
    }

    const featureCollection = { type: 'FeatureCollection', features }

    const [extent] = await query(
        `SELECT min(ST_XMin(${g})) AS minx, min(ST_YMin(${g})) AS miny, ` +
        `max(ST_XMax(${g})) AS maxx, max(ST_YMax(${g})) AS maxy FROM "${table}";`
    )

    let bounds = null
    if (extent && extent.minx != null && Number.isFinite(Number(extent.minx))) {
        bounds = [
            [Number(extent.minx), Number(extent.miny)],
            [Number(extent.maxx), Number(extent.maxy)],
        ]
    }

    return { featureCollection, bounds }
}
