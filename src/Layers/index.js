import { BitmapLayer, GeoJsonLayer } from '@deck.gl/layers';
import { TileLayer } from '@deck.gl/geo-layers';

// OSM タイルのベースマップレイヤーを生成する。
function createBaseLayer() {
    return new TileLayer({
        id: 'osm-base',
        data: "https://c.tile.openstreetmap.org/{z}/{x}/{y}.png",

        minZoom: 0,
        maxZoom: 19,
        tileSize: 256,

        renderSubLayers: (props) => {
            const {
                bbox: { west, south, east, north }
            } = props.tile;

            return new BitmapLayer(props, {
                data: null,
                image: props.data,
                bounds: [west, south, east, north]
            });
        }
    });
}

// アップロードしたデータレイヤーの定義配列を受け取り、
// ベースマップと合わせて deck.gl のレイヤー配列を返す。
// layers: [{ name, featureCollection, color?, visible? }]
export function renderLayers(layers = []) {
    const dataLayers = layers
        .filter((l) => l.visible !== false)
        .map((l) => {
            const color = l.color ?? [255, 140, 0];
            return new GeoJsonLayer({
                id: `data-${l.name}`,
                data: l.featureCollection,
                pickable: true,
                stroked: true,
                filled: true,
                pointType: 'circle',
                getFillColor: [...color, 160],
                getLineColor: [...color, 255],
                lineWidthMinPixels: 1,
                getPointRadius: 5,
                pointRadiusUnits: 'pixels',
            });
        });

    return [createBaseLayer(), ...dataLayers];
}
