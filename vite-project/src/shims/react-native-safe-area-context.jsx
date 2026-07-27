import { View } from 'react-native'

export function SafeAreaProvider({ children, style }) {
  return <View style={[{ flex: 1 }, style]}>{children}</View>
}

export function SafeAreaView({ children, style, ...rest }) {
  return (
    <View style={[{ flex: 1 }, style]} {...rest}>
      {children}
    </View>
  )
}
