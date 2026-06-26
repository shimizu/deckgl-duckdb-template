# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## コマンド

```bash
npm run dev      # 開発サーバー起動 (Vite, 通常 http://localhost:5173)
npm run build    # 本番ビルド (出力: dist/)
npm run preview  # ビルド結果のプレビュー
npm run lint     # ESLint (--max-warnings 0、警告ゼロを強制)
```

テストフレームワークは未導入。

## プロジェクトの目的

deck.gl ミニマルテンプレートをベースに、**DuckDB-Wasm（Spatial Extension）を使ったブラウザ完結型の Web 地図アプリ**を構築する（`plan.md` 参照）。GeoJSON / GeoParquet / FlatGeobuf をアップロードして DuckDB のテーブルに取り込み、SQL（Spatial 関数）で処理して deck.gl レイヤーとして地図表示することを目指す。

開発方針として、**DuckDB-Wasm の起動と Spatial Extension（`INSTALL spatial; LOAD spatial;`）の動作確認を最優先**で行い、両方が動くことを確認してから次の機能へ進む。

## アーキテクチャ

現状は OSM タイルを表示するだけの最小構成。

- `src/main.jsx` — エントリーポイント。`App` を `#root` にマウント（React 19、`StrictMode` なし）。
- `src/App.jsx` — `DeckGL` キャンバスと `INITIAL_VIEW_STATE`（緯度経度・ズーム等）を定義。`renderLayers()` の戻り値を `layers` に渡す。ベースマップ用の地図ライブラリ（MapLibre 等）は使わず、deck.gl の `TileLayer` で OSM タイルを直接描画している。
- `src/Layers/index.js` — `renderLayers()` がレイヤー配列を返す唯一の場所。現在は OSM `TileLayer`（`renderSubLayers` で `BitmapLayer` 化）のみ。**新規レイヤーはここに追加する。**
- `src/index.css` — グローバルスタイル（UI もプレーン CSS で実装する方針）。

## 技術スタック・規約

- **ビルド**: Vite 8 + `@vitejs/plugin-react` + `vite-plugin-wasm`（WASM 対応のため導入済み。DuckDB-Wasm のために維持すること）。
- **`vite.config.js`**: `base: "./"`（相対パス出力）。`react` / `deckgl` を手動チャンク分割。
- **deck.gl**: v9 系。レイヤーは `@deck.gl/layers`・`@deck.gl/geo-layers` 等からインポート。
- **状態管理**: ライブラリなし（React の `useState` のみ）。
- DuckDB-Wasm は jsDelivr CDN バンドル（`getJsDelivrBundles()`）で配布する方針。Spatial Extension も CDN から取得する。

## 参考資料

`reference/duckdb/` に DuckDB-Wasm の Getting Started、Spatial 関数一覧、R-Tree インデックスの資料がある。Spatial 関数の使い方を確認する際はここを参照する。
