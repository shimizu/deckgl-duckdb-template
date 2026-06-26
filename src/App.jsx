import { useState, useEffect, useCallback } from 'react'
import DeckGL from '@deck.gl/react';
import { WebMercatorViewport } from '@deck.gl/core';

import { renderLayers } from './Layers'
import { query } from './duckdb/db'
import { loadFile } from './duckdb/loadFile'
import { tableToGeoJSON } from './duckdb/toGeoJSON'
import FileUpload from './components/FileUpload'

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
  const [layers, setLayers] = useState([]) // { name, featureCollection, color, visible, featureCount }
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  // フェーズ1: DuckDB-Wasm 起動 + Spatial Extension の動作確認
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
    // 単一点や極小範囲は fitBounds がうまく機能しないため中心＋固定ズーム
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

  // ファイルアップロード処理
  const handleFiles = useCallback(async (files) => {
    setBusy(true)
    setMessage('')
    let lastBounds = null
    try {
      for (const file of files) {
        const { name, geomColumn, featureCount } = await loadFile(file)
        const { featureCollection, bounds } = await tableToGeoJSON(name, geomColumn)
        setLayers((prev) => {
          const color = PALETTE[prev.length % PALETTE.length]
          return [...prev, { name, featureCollection, color, visible: true, featureCount }]
        })
        lastBounds = bounds ?? lastBounds
        setMessage(`追加: ${name}（${featureCount} 件）`)
      }
      fitToBounds(lastBounds)
    } catch (e) {
      setMessage(`エラー: ${String(e?.message ?? e)}`)
    } finally {
      setBusy(false)
    }
  }, [fitToBounds])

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

        {layers.length > 0 && (
          <div className="layer-list">
            <h3>レイヤー</h3>
            <ul>
              {layers.map((l) => (
                <li key={l.name}>
                  <span className="swatch" style={{ background: `rgb(${l.color.join(',')})` }} />
                  <code>{l.name}</code> <small>({l.featureCount})</small>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="duckdb-status">
          {status === 'initializing' && <p>DuckDB 初期化中…</p>}
          {status === 'ready' && <p className="ok">DuckDB + Spatial: OK</p>}
          {status === 'error' && <p className="error">DuckDB エラー: {errorMessage}</p>}
          {message && <p className="msg">{message}</p>}
        </div>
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
