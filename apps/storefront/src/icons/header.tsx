type IconProps = {
  color?: string
  size?: number
  className?: string
}

const Svg = ({
  size = 24,
  className = '',
  children,
}: {
  size?: number
  className?: string
  children: React.ReactNode
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 512 512"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    {children}
  </svg>
)

const STAR =
  'M0,-100 Q0,0 100,0 Q0,0 0,100 Q0,0 -100,0 Q0,0 0,-100 Z'

export function HeaderAssistantIcon({
  color = 'currentColor',
  size = 24,
  className = '',
}: IconProps) {
  return (
    <Svg size={size} className={className}>
      <g fill={color} stroke={color} strokeWidth={14} strokeLinejoin="round">
        <path transform="translate(168,256) scale(1.6)" d={STAR} />
        <path transform="translate(388,136) scale(0.78)" d={STAR} />
        <path transform="translate(388,378) scale(0.78)" d={STAR} />
      </g>
    </Svg>
  )
}

export function HeaderOrdersIcon({
  color = 'currentColor',
  size = 24,
  className = '',
}: IconProps) {
  return (
    <Svg size={size} className={className}>
      <g fill={color}>
        <path d="M440.9,136.3a4,4,0,0,0,0-6.91L288.16,40.65a64.14,64.14,0,0,0-64.33,0L71.12,129.39a4,4,0,0,0,0,6.91L254,243.88a4,4,0,0,0,4.06,0Z" />
        <path d="M54,163.51A4,4,0,0,0,48,167V340.89a48,48,0,0,0,23.84,41.39L234,479.51a4,4,0,0,0,6-3.46V274.3a4,4,0,0,0-2-3.46Z" />
        <path d="M272,275v201a4,4,0,0,0,6,3.46l162.15-97.23A48,48,0,0,0,464,340.89V167a4,4,0,0,0-6-3.45l-184,108A4,4,0,0,0,272,275Z" />
      </g>
    </Svg>
  )
}

export function HeaderFavoritesIcon({
  color = 'currentColor',
  size = 24,
  className = '',
}: IconProps) {
  return (
    <Svg size={size} className={className}>
      <path
        fill={color}
        d="M256,448a32,32,0,0,1-18-5.57c-78.59-53.35-112.62-89.93-131.39-112.8-40-48.75-59.15-98.8-58.61-153C48.63,114.52,98.46,64,159.08,64c44.08,0,74.61,24.83,92.39,45.51a6,6,0,0,0,9.06,0C278.31,88.81,308.84,64,352.92,64,413.54,64,463.37,114.52,464,176.64c.54,54.21-18.63,104.26-58.61,153-18.77,22.87-52.8,59.45-131.39,112.8A32,32,0,0,1,256,448Z"
      />
    </Svg>
  )
}

export function HeaderProfileIcon({
  color = 'currentColor',
  size = 24,
  className = '',
}: IconProps) {
  return (
    <Svg size={size} className={className}>
      <g fill={color}>
        <path d="M332.64,64.58C313.18,43.57,286,32,256,32c-30.16,0-57.43,11.5-76.8,32.38-19.58,21.11-29.12,49.8-26.88,80.78C156.76,206.28,203.27,256,256,256s99.16-49.71,103.67-110.82C361.94,114.48,352.34,85.85,332.64,64.58Z" />
        <path d="M432,480H80A31,31,0,0,1,55.8,468.87c-6.5-7.77-9.12-18.38-7.18-29.11C57.06,392.94,83.4,353.61,124.8,326c36.78-24.51,83.37-38,131.2-38s94.42,13.5,131.2,38c41.4,27.6,67.74,66.93,76.18,113.75,1.94,10.73-.68,21.34-7.18,29.11A31,31,0,0,1,432,480Z" />
      </g>
    </Svg>
  )
}

export function HeaderCartIcon({
  color = 'currentColor',
  size = 24,
  className = '',
}: IconProps) {
  return (
    <Svg size={size} className={className}>
      <g fill={color}>
        <circle cx="176" cy="416" r="32" />
        <circle cx="400" cy="416" r="32" />
        <path d="M456.8,120.78A23.92,23.92,0,0,0,438.24,112H133.89l-6.13-34.78A16,16,0,0,0,112,64H48a16,16,0,0,0,0,32H98.58l45.66,258.78A16,16,0,0,0,160,368H416a16,16,0,0,0,0-32H173.42l-5.64-32H409.44A24.07,24.07,0,0,0,433,284.71l28.8-144A24,24,0,0,0,456.8,120.78Z" />
      </g>
    </Svg>
  )
}
