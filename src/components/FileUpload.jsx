import { useRef, useState } from 'react'

// ファイルアップロード UI。選択されたファイルを onFiles に渡す。
function FileUpload({ onFiles, busy }) {
    const inputRef = useRef(null)
    const [dragOver, setDragOver] = useState(false)

    const handleChange = (e) => {
        const files = Array.from(e.target.files ?? [])
        if (files.length) onFiles(files)
        e.target.value = '' // 同じファイルを再選択できるようリセット
    }

    const handleDrop = (e) => {
        e.preventDefault()
        setDragOver(false)
        const files = Array.from(e.dataTransfer.files ?? [])
        if (files.length) onFiles(files)
    }

    return (
        <div className="file-upload">
            <h3>ファイル追加</h3>
            <div
                className={`dropzone${dragOver ? ' dragover' : ''}`}
                onClick={() => inputRef.current?.click()}
                onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
                onDragLeave={() => setDragOver(false)}
                onDrop={handleDrop}
            >
                {busy ? '読み込み中…' : 'クリックまたはドロップ'}
                <div className="hint">.geojson / .json / .fgb / .parquet</div>
            </div>
            <input
                ref={inputRef}
                type="file"
                accept=".geojson,.json,.fgb,.parquet"
                multiple
                style={{ display: 'none' }}
                onChange={handleChange}
            />
        </div>
    )
}

export default FileUpload
