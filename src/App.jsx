import { useState, useEffect, useCallback } from 'react'
import DeckGL from '@deck.gl/react';
import { WebMercatorViewport } from '@deck.gl/core';

import { renderLayers } from './Layers'
import { query } from './duckdb/db'
import { loadFile, loadSqlAsTable, dropTable } from './duckdb/loadFile'
import { tableToGeoJSON } from './duckdb/toGeoJSON'
import FileUpload from './components/FileUpload'
import LayerPanel from './components/LayerPanel'
import SqlPanel from './components/SqlPanel'

import "./index.css";

// 初期ビューポートの設定
const INITIAL_VIEW_STATE = {
  latitude: 35.73202612464274,
  longitude: 137.53268402693763,
  bearing: 0,
  pitch: 0,
  zoom: 4
};

// レイヤーごとに割り当てる配色パレット
const PALETTE = [
  [255, 140, 0], [0, 122, 255], [52, 199, 89],
  [175, 82, 222], [255, 45, 85], [255, 204, 0],
]

function App() {
  const [viewState, setViewState] = useState(INITIAL_VIEW_STATE)
  const [layers, setLayers] = useState([]) // { name, featureCollection, color, visible, featureCount, bounds }
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  // DuckDB-Wasm + Spatial の初期化状態
  const [status, setStatus] = useState('initializing') // initializing | ready | error
  const [errorMessage, setErrorMessage] = useState('')

  useEffect(() => {
    let cancelled = false
    async function check() {
      try {
        await query("SELECT ST_AsText(ST_Point(0, 0));")
        if (cancelled) return
        setStatus('ready')
      } catch (e) {
        if (cancelled) return
        setErrorMessage(String(e?.message ?? e))
        setStatus('error')
      }
    }
    check()
    return () => { cancelled = true }
  }, [])

  // bounds にビューをフィットさせる
  const fitToBounds = useCallback((bounds) => {
    if (!bounds) return
    const [[minX, minY], [maxX, maxY]] = bounds
    const width = window.innerWidth
    const height = window.innerHeight
    if (minX === maxX || minY === maxY) {
      setViewState((v) => ({
        ...v,
        longitude: (minX + maxX) / 2,
        latitude: (minY + maxY) / 2,
        zoom: 12,
        transitionDuration: 500,
      }))
      return
    }
    const vp = new WebMercatorViewport({ width, height })
    const { longitude, latitude, zoom } = vp.fitBounds(
      [[minX, minY], [maxX, maxY]],
      { padding: 40 }
    )
    setViewState((v) => ({ ...v, longitude, latitude, zoom, transitionDuration: 500 }))
  }, [])

  // テーブル化済みの情報からレイヤーを state に追加し、ビューをフィットする
  const addLayerFromTable = useCallback(async ({ name, geomColumn, featureCount }) => {
    const { featureCollection, bounds } = await tableToGeoJSON(name, geomColumn)
    setLayers((prev) => {
      const color = PALETTE[prev.length % PALETTE.length]
      return [...prev, { name, featureCollection, color, visible: true, featureCount, bounds }]
    })
    fitToBounds(bounds)
    return { name, featureCount }
  }, [fitToBounds])

  // ファイルアップロード処理
  const handleFiles = useCallback(async (files) => {
    setBusy(true); setMessage('')
    try {
      for (const file of files) {
        const info = await loadFile(file)
        await addLayerFromTable(info)
        setMessage(`追加: ${info.name}（${info.featureCount} 件）`)
      }
    } catch (e) {
      setMessage(`エラー: ${String(e?.message ?? e)}`)
    } finally {
      setBusy(false)
    }
  }, [addLayerFromTable])

  // SQL 結果をレイヤー化（SqlPanel から呼ばれる。エラーは呼び出し側で表示）
  const handleAddSqlLayer = useCallback(async (sql) => {
    const info = await loadSqlAsTable(sql)
    await addLayerFromTable(info)
    setMessage(`追加: ${info.name}（${info.featureCount} 件）`)
  }, [addLayerFromTable])

  // 表示/非表示の切替
  const handleToggle = useCallback((name) => {
    setLayers((prev) => prev.map((l) => (l.name === name ? { ...l, visible: !l.visible } : l)))
  }, [])

  // 指定レイヤーの範囲にズーム
  const handleZoom = useCallback((name) => {
    const layer = layers.find((l) => l.name === name)
    if (layer) fitToBounds(layer.bounds)
  }, [layers, fitToBounds])

  // レイヤー削除（テーブルも DROP）
  const handleRemove = useCallback(async (name) => {
    try {
      await dropTable(name)
    } catch { /* テーブルが既に無くても無視 */ }
    setLayers((prev) => prev.filter((l) => l.name !== name))
  }, [])

  return (
    <div>
      <DeckGL
        viewState={viewState}
        controller={true}
        onViewStateChange={({ viewState: vs }) => setViewState(vs)}
        layers={renderLayers(layers)}
      >
      </DeckGL>

      <div className="panel panel-left">
        <FileUpload onFiles={handleFiles} busy={busy} />

        <LayerPanel
          layers={layers}
          onToggle={handleToggle}
          onZoom={handleZoom}
          onRemove={handleRemove}
        />

        <div className="duckdb-status">
          {status === 'initializing' && <p>DuckDB 初期化中…</p>}
          {status === 'ready' && <p className="ok">DuckDB + Spatial: OK</p>}
          {status === 'error' && <p className="error">DuckDB エラー: {errorMessage}</p>}
          {message && <p className="msg">{message}</p>}
        </div>
      </div>

      <div className="panel panel-bottom">
        <SqlPanel onAddLayer={handleAddSqlLayer} />
      </div>

      <div className="attribution">
        <a
          href="http://www.openstreetmap.org/about/"
          target="_blank"
          rel="noopener noreferrer"
        >
          © OpenStreetMap
        </a>
      </div>
    </div>
  );
}

export default App
