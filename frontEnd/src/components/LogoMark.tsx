import logoMark from '../assets/algolens-mark.png'

// The AlgoLens shutter logo.
function LogoMark({ className = '', size }: { className?: string; size?: number }) {
  return (
    <span className={`logo-mark ${className}`} style={size ? { width: size, height: size } : undefined} aria-hidden>
      <img src={logoMark} alt="" width={378} height={378} />
    </span>
  )
}

export default LogoMark
