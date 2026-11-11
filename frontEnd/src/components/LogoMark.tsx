import logoMark from '../assets/algolens-mark.png'

// The AlgoLens shutter. Its centre opening is transparent in the PNG; a frosted glass layer
// (cut to the exact opening by assets/algolens-mark-opening.png, see App.css) sits behind it.
function LogoMark({ className = '', size }: { className?: string; size?: number }) {
  return (
    <span className={`logo-mark ${className}`} style={size ? { width: size, height: size } : undefined} aria-hidden>
      <span className="logo-glass" />
      <img src={logoMark} alt="" width={378} height={378} />
    </span>
  )
}

export default LogoMark
