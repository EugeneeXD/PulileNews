import { View } from 'react-native'

function getGradientDirection(start, end) {
  if (!start || !end) return 'to bottom'

  const dx = end.x - start.x
  const dy = end.y - start.y

  if (Math.abs(dx) < 0.01 && dy > 0) return 'to bottom'
  if (Math.abs(dx) < 0.01 && dy < 0) return 'to top'
  if (Math.abs(dy) < 0.01 && dx > 0) return 'to right'
  if (Math.abs(dy) < 0.01 && dx < 0) return 'to left'

  const angle = Math.atan2(dy, dx) * (180 / Math.PI) + 90
  return `${angle}deg`
}

export function LinearGradient({ colors, start, end, style, children, ...rest }) {
  const direction = getGradientDirection(start, end)
  const backgroundImage = `linear-gradient(${direction}, ${colors.join(', ')})`

  return (
    <View style={[style, { backgroundImage }]} {...rest}>
      {children}
    </View>
  )
}
