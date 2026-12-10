// Karte in der Web-App: dunkle Kartenkacheln von CARTO (Daten: OpenStreetMap), ohne Kartenbibliothek.
// Wie bei Apple Maps sieht der Kachel-Anbieter, welche Gegend geladen wird, und die IP-Adresse.
import { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { C } from '../design/tokens';

const TILE = 256;
const SPAN_DEG = 0.06; // wie latitudeDelta/longitudeDelta der nativen Karte

const tileUrl = (z: number, x: number, y: number) => `https://${'abcd'[(x + y) % 4]}.basemaps.cartocdn.com/dark_all/${z}/${x}/${y}@2x.png`;

function worldPx(lat: number, lon: number, z: number) {
  const size = TILE * 2 ** z;
  const s = Math.sin((Math.max(-85, Math.min(85, lat)) * Math.PI) / 180);
  return { x: ((lon + 180) / 360) * size, y: (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * size };
}

export function MiniMap({ lat, lon, interactive = false }: { lat: number; lon: number; interactive?: boolean }) {
  const [box, setBox] = useState<{ w: number; h: number } | null>(null);
  const [zoomShift, setZoomShift] = useState(0);

  const tiles: { key: string; uri: string; left: number; top: number }[] = [];
  let zoom = 0;
  if (box && box.w > 0 && box.h > 0) {
    const base = Math.floor(Math.log2((360 * box.w) / (TILE * SPAN_DEG)));
    zoom = Math.max(3, Math.min(17, base + zoomShift));
    const n = 2 ** zoom;
    const c = worldPx(lat, lon, zoom);
    const left = c.x - box.w / 2;
    const top = c.y - box.h / 2;
    for (let ty = Math.floor(top / TILE); ty <= Math.floor((top + box.h) / TILE); ty++) {
      if (ty < 0 || ty >= n) continue;
      for (let tx = Math.floor(left / TILE); tx <= Math.floor((left + box.w) / TILE); tx++) {
        const wx = ((tx % n) + n) % n;
        tiles.push({ key: `${zoom}/${tx}/${ty}`, uri: tileUrl(zoom, wx, ty), left: tx * TILE - left, top: ty * TILE - top });
      }
    }
  }

  return (
    <View
      style={[StyleSheet.absoluteFill, styles.map]}
      pointerEvents={interactive ? 'box-none' : 'none'}
      onLayout={(e) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
    >
      {tiles.map((t) => (
        <Image key={t.key} source={{ uri: t.uri }} style={[styles.tile, { left: t.left, top: t.top }]} />
      ))}
      {box ? <View style={[styles.pin, { left: box.w / 2 - 7, top: box.h / 2 - 7 }]} /> : null}
      {interactive ? (
        <View style={styles.zoom}>
          {(
            [
              ['+', 1],
              ['−', -1],
            ] as const
          ).map(([label, d]) => (
            <Pressable key={label} onPress={() => setZoomShift((z) => z + d)} style={styles.zoomBtn} accessibilityLabel={d > 0 ? 'Näher' : 'Weiter weg'}>
              <Text style={styles.zoomText}>{label}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      <Text style={styles.credit} numberOfLines={1}>
        © OpenStreetMap · © CARTO
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  map: { overflow: 'hidden', backgroundColor: '#0e0f14' },
  tile: { position: 'absolute', width: TILE, height: TILE },
  pin: { position: 'absolute', width: 14, height: 14, borderRadius: 7, backgroundColor: C.amber, borderWidth: 2, borderColor: '#fff' },
  zoom: { position: 'absolute', right: 8, top: 8, gap: 6 },
  zoomBtn: { width: 32, height: 32, borderRadius: 16, backgroundColor: 'rgba(12,15,36,0.8)', alignItems: 'center', justifyContent: 'center' },
  zoomText: { color: C.fg, fontSize: 18, lineHeight: 20 },
  credit: { position: 'absolute', right: 4, bottom: 2, fontSize: 7, color: 'rgba(238,240,255,0.45)' },
});
