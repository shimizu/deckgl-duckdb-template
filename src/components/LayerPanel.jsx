// レイヤー一覧パネル。表示/非表示の切替、ズーム、削除を行う。
// layers: [{ name, color, visible, featureCount }]
function LayerPanel({ layers, onToggle, onZoom, onRemove }) {
    if (layers.length === 0) return null

    return (
        <div className="layer-list">
            <h3>レイヤー（{layers.length}）</h3>
            <ul>
                {layers.map((l) => (
                    <li key={l.name}>
                        <input
                            type="checkbox"
                            checked={l.visible !== false}
                            onChange={() => onToggle(l.name)}
                            title="表示/非表示"
                        />
                        <span className="swatch" style={{ background: `rgb(${l.color.join(',')})` }} />
                        <span className="layer-name">
                            <code>{l.name}</code> <small>({l.featureCount})</small>
                        </span>
                        <button className="icon-btn" onClick={() => onZoom(l.name)} title="この範囲にズーム">⌖</button>
                        <button className="icon-btn danger" onClick={() => onRemove(l.name)} title="削除">×</button>
                    </li>
                ))}
            </ul>
        </div>
    )
}

export default LayerPanel
