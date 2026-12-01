import { useContext } from 'react'
import { Quality } from './modules'

/** Plain white studio: no sky, no backdrop. The suite floats in empty white space with soft daylight. */
export default function Studio({ low }: { low: boolean }) {
  const { shadows } = useContext(Quality)
  return (
    <>
      <hemisphereLight intensity={1.15} color="#ffffff" groundColor="#d9d9d6" />
      <ambientLight intensity={0.25} color="#ffffff" />
      <directionalLight
        castShadow={shadows && !low}
        intensity={2.3}
        color="#fffaf3"
        position={[-8, 9, 6]}
        shadow-mapSize={[1536, 1536]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
        shadow-radius={6}
        shadow-camera-left={-16}
        shadow-camera-right={16}
        shadow-camera-top={16}
        shadow-camera-bottom={-16}
        shadow-camera-near={0.5}
        shadow-camera-far={50}
      />
      <directionalLight position={[7, 4, 8]} intensity={0.5} color="#ffffff" />
    </>
  )
}
