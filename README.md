# DuckDB-Wasm Web 地図アプリ (React + Vite + deck.gl)

ブラウザだけで完結する Web 地図アプリです。[deck.gl](https://deck.gl/) による地図描画と [DuckDB-Wasm](https://duckdb.org/docs/api/wasm/overview)（Spatial Extension）を組み合わせ、**GeoJSON / GeoParquet / FlatGeobuf** ファイルをアップロードして DuckDB のテーブルに取り込み、SQL（空間関数）で処理してレイヤー表示できます。サーバーは不要で、データ処理はすべてブラウザ内（WebAssembly）で行われます。

## 主な機能

- **ファイルアップロード**: GeoJSON / GeoParquet / FlatGeobuf をドラッグ&ドロップまたはクリックで読み込み、DuckDB のテーブル化（`ST_Read` / `read_parquet`）。読み込み後はデータ範囲へ自動ズーム。
- **レイヤーパネル**: 読み込んだレイヤーの表示/非表示の切替、範囲へのズーム、削除（`DROP TABLE`）。
- **SQL 入力パネル**: 任意の SQL を実行して結果を表で確認。ジオメトリ列（`GEOMETRY` 型）を含む `SELECT` はそのまま新規レイヤーとして地図化（例: `SELECT name, ST_Buffer(geom, 0.1) AS geom FROM <table>`）。
- **地図描画**: OpenStreetMap タイルをベースマップに、取り込んだデータを deck.gl の `GeoJsonLayer` で描画。

## 技術スタック

- **deck.gl v9** — WebGL ベースの地理空間可視化（`@deck.gl/react` / `@deck.gl/layers` / `@deck.gl/geo-layers`）
- **DuckDB-Wasm** — ブラウザ内の分析用 SQL データベース。Spatial Extension と各バンドルは jsDelivr CDN から取得（`getJsDelivrBundles()`）
- **React 19** — UI（状態管理は `useState` のみ、追加ライブラリなし）
- **Vite 8** — 開発サーバー / ビルド（`vite-plugin-wasm` で WASM 対応）
- **OpenStreetMap** — ベースマップタイル

## プロジェクト構成

```
src/
├── main.jsx              エントリーポイント
├── App.jsx               全体レイアウト・状態管理・ビュー連動（自動ズーム）
├── index.css            グローバルスタイル（UI はプレーン CSS）
├── Layers/
│   └── index.js          renderLayers(layers): OSM TileLayer + GeoJsonLayer を生成
├── duckdb/
│   ├── db.js             DuckDB-Wasm 初期化（jsDelivr）+ INSTALL/LOAD spatial、query ヘルパー
│   ├── loadFile.js       ファイル/SQL からテーブル化、ジオメトリ列検出、DROP TABLE
│   └── toGeoJSON.js      ST_AsGeoJSON で FeatureCollection 化 + bounds 取得
└── components/
    ├── FileUpload.jsx    ファイルアップロード UI
    ├── LayerPanel.jsx    レイヤー一覧（表示切替・ズーム・削除）
    └── SqlPanel.jsx      SQL 実行・結果表示・レイヤー化
```

## アーキテクチャ概要

1. `src/duckdb/db.js` が jsDelivr バンドルで `AsyncDuckDB` をシングルトン初期化し、`INSTALL spatial; LOAD spatial;` を実行する。
2. アップロードされた `File` は `registerFileBuffer` で DuckDB の仮想ファイルシステムに登録され、`loadFile.js` が拡張子に応じて `ST_Read`（GeoJSON / FlatGeobuf）または `read_parquet`（GeoParquet）でテーブル化する。
3. `toGeoJSON.js` が `ST_AsGeoJSON` で各行を GeoJSON Feature に変換し、`ST_XMin/…` で求めた範囲を `App.jsx` が `WebMercatorViewport.fitBounds` でビューに反映する。
4. `Layers/index.js` の `renderLayers(layers)` がベースマップと各データレイヤーを返し、`App.jsx` の `DeckGL` に渡す。

## 利用開始方法

### 前提条件

- [Node.js](https://nodejs.org/) 18.x 以降
- [npm](https://www.npmjs.com/)

### インストールと起動

```bash
npm install      # 依存関係のインストール
npm run dev      # 開発サーバー起動（通常 http://localhost:5173）
```

起動後、左パネルのアップロード欄からファイルを選択すると地図に表示されます。動作確認用サンプルとして `public/sample.geojson` / `public/sample.fgb` を同梱しています。

### コマンド

```bash
npm run dev      # 開発サーバー（HMR 対応）
npm run build    # 本番ビルド（出力: dist/）
npm run preview  # ビルド結果のプレビュー
npm run lint     # ESLint（--max-warnings 0、警告ゼロを強制）
```

## 補足

- DuckDB-Wasm と Spatial Extension は初回起動時に CDN から取得されるため、オフライン環境では動作しません。
- 空間関数の詳細は `reference/duckdb/`（DuckDB Getting Started、Spatial 関数一覧、R-Tree インデックス）を参照してください。
