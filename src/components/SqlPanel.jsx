import { useState } from 'react'
import { query } from '../duckdb/db'

const MAX_ROWS = 100

// セル値を表示用文字列に変換する（BigInt やオブジェクトも安全に扱う）。
function formatCell(v) {
    if (v == null) return ''
    if (typeof v === 'bigint') return v.toString()
    if (typeof v === 'object') {
        try { return JSON.stringify(v) } catch { return String(v) }
    }
    return String(v)
}

// SQL 入力パネル。任意 SQL の実行・結果表示と、SELECT 結果のレイヤー化を行う。
function SqlPanel({ onAddLayer }) {
    const [sql, setSql] = useState("SELECT * FROM information_schema.tables WHERE table_schema='main';")
    const [rows, setRows] = useState(null)
    const [columns, setColumns] = useState([])
    const [error, setError] = useState('')
    const [busy, setBusy] = useState(false)
    const [info, setInfo] = useState('')

    const run = async () => {
        setBusy(true); setError(''); setInfo('')
        try {
            const result = await query(sql)
            setRows(result.slice(0, MAX_ROWS))
            setColumns(result.length ? Object.keys(result[0]) : [])
            setInfo(`${result.length} 行${result.length > MAX_ROWS ? `（先頭 ${MAX_ROWS} 行を表示）` : ''}`)
        } catch (e) {
            setRows(null); setColumns([])
            setError(String(e?.message ?? e))
        } finally {
            setBusy(false)
        }
    }

    const addAsLayer = async () => {
        setBusy(true); setError(''); setInfo('')
        try {
            await onAddLayer(sql)
            setInfo('レイヤーを追加しました')
        } catch (e) {
            setError(String(e?.message ?? e))
        } finally {
            setBusy(false)
        }
    }

    return (
        <div className="sql-panel">
            <h3>SQL</h3>
            <textarea
                value={sql}
                onChange={(e) => setSql(e.target.value)}
                spellCheck={false}
                rows={4}
            />
            <div className="sql-actions">
                <button onClick={run} disabled={busy}>実行</button>
                <button onClick={addAsLayer} disabled={busy}>レイヤーとして追加</button>
                {info && <span className="sql-info">{info}</span>}
            </div>
            {error && <p className="sql-error">{error}</p>}
            {rows && rows.length > 0 && (
                <div className="sql-result">
                    <table>
                        <thead>
                            <tr>{columns.map((c) => <th key={c}>{c}</th>)}</tr>
                        </thead>
                        <tbody>
                            {/* 静的な結果表示で並び替えがないため index を key に使う */}
                            {rows.map((r, i) => (
                                // eslint-disable-next-line @eslint-react/no-array-index-key
                                <tr key={i}>
                                    {columns.map((c) => <td key={c}>{formatCell(r[c])}</td>)}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
            {rows && rows.length === 0 && <p className="sql-info">結果 0 行</p>}
        </div>
    )
}

export default SqlPanel
