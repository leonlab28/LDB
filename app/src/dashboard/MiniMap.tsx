import { StyleSheet, View } from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import { C } from '../design/tokens';

/** Apple-Karte um den Standort. Die Web-App nutzt MiniMap.web.tsx. */
export function MiniMap({ lat, lon, interactive = false }: { lat: number; lon: number; interactive?: boolean }) {
  return (
    <MapView
      style={StyleSheet.absoluteFill}
      pointerEvents={interactive ? 'auto' : 'none'}
      userInterfaceStyle="dark"
      scrollEnabled={interactive}
      zoomEnabled={interactive}
      rotateEnabled={false}
      pitchEnabled={false}
      showsPointsOfInterests={false}
      region={{ latitude: lat, longitude: lon, latitudeDelta: 0.06, longitudeDelta: 0.06 }}
    >
      <Marker coordinate={{ latitude: lat, longitude: lon }} anchor={{ x: 0.5, y: 0.5 }}>
        <View style={styles.pin} />
      </Marker>
    </MapView>
  );
}

const styles = StyleSheet.create({
  pin: { width: 14, height: 14, borderRadius: 7, backgroundColor: C.amber, borderWidth: 2, borderColor: '#fff' },
});
