このdeck-minimum-template-jsを使って、duckdb(wasm版)のweb地図を作る。


仕様

・geojsonやgeoParquet,flatgeobufファイルをアップロードしてduckdbのテーブルに追加し、レイヤーとして地図に表示する。
・duckdbのSpatial Extensionを用いてアップしたデータを処理できるようにする


UI
・地図
・ファイルアップロードダイアログ
・レイヤーパネル
・sql入力パネル


参考
./reference/duckdb


開発時は
duckdb-wasmの動作確認とSpatial Extensionのインストールを最優先。
両方が正しく動いていることを書確認してから次のタスクへ。