import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import React from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { PickupDrawerHost } from "../components/PickupDrawer";
import { CartProvider } from "../lib/cart";
import { WarmAssets } from "../lib/warm-assets";
import { LanguageProvider } from "../lib/i18n";
import { theme } from "../theme";

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <LanguageProvider>
        <CartProvider>
        <StatusBar style="dark" />
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: theme.colors.background },
            headerTintColor: theme.colors.text,
            headerTitleStyle: { fontWeight: "700" },
            contentStyle: { backgroundColor: theme.colors.backgroundSecondary },
          }}
        >
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="review-media" options={{ headerShown: false }} />
          <Stack.Screen name="qr-payments" options={{ headerShown: false }} />
          <Stack.Screen name="my-hybreed" options={{ headerShown: false }} />
          <Stack.Screen
            name="gift-certificates"
            options={{ headerShown: false }}
          />

          <Stack.Screen name="black-friday" options={{ headerShown: false }} />
          <Stack.Screen name="campaign/[key]" options={{ headerShown: false }} />
          <Stack.Screen name="(auction)" options={{ headerShown: false }} />
          <Stack.Screen name="auction-feed" options={{ headerShown: false }} />
          <Stack.Screen name="auction/[id]" options={{ headerShown: false }} />
          <Stack.Screen name="sell" options={{ headerShown: false }} />
          <Stack.Screen name="become-seller" options={{ headerShown: false }} />
          <Stack.Screen name="checkout" options={{ headerShown: false }} />
          <Stack.Screen name="search" options={{ headerShown: false }} />
          <Stack.Screen
            name="image-search"
            options={{
              headerShown: false,
              animation: "slide_from_bottom",
              gestureEnabled: false,
            }}
          />
          <Stack.Screen name="select-item" options={{ headerShown: false }} />
          <Stack.Screen name="visual-search" options={{ headerShown: false }} />
          <Stack.Screen
            name="search-input"
            options={{ headerShown: false, animation: "fade" }}
          />
          <Stack.Screen name="category/[handle]" options={{ headerShown: false }} />
          <Stack.Screen name="list/[name]" options={{ headerShown: false }} />
          <Stack.Screen name="lists" options={{ headerShown: false }} />
          <Stack.Screen name="add-to-list" options={{ headerShown: false }} />
          <Stack.Screen name="kids-mode" options={{ headerShown: false }} />
          <Stack.Screen name="waitlist" options={{ headerShown: false }} />
          <Stack.Screen name="notifications" options={{ headerShown: false }} />
          <Stack.Screen name="history" options={{ headerShown: false }} />
          <Stack.Screen name="transactions" options={{ headerShown: false }} />
          <Stack.Screen name="installments" options={{ headerShown: false }} />
          <Stack.Screen name="my-products" options={{ headerShown: false }} />
          <Stack.Screen name="my-orders" options={{ headerShown: false }} />
          <Stack.Screen
            name="order/[id]"
            options={{
              headerShown: false,
              animation: "slide_from_right",
            }}
          />
          <Stack.Screen
            name="product/[handle]"
            options={{ headerShown: false, animation: "slide_from_right" }}
          />
          <Stack.Screen
            name="product/[handle]/questions"
            options={{ headerShown: false, animation: "slide_from_right" }}
          />
          <Stack.Screen
            name="product/[handle]/reviews"
            options={{ headerShown: false, animation: "slide_from_right" }}
          />
          <Stack.Screen
            name="seller/[id]"
            options={{ headerShown: false, animation: "slide_from_right" }}
          />
          <Stack.Screen
            name="seller/catalog"
            options={{ headerShown: false, animation: "slide_from_right" }}
          />
          <Stack.Screen name="my-product/[id]" options={{ headerShown: false }} />
          <Stack.Screen name="my-questions" options={{ headerShown: false }} />
          <Stack.Screen name="returns" options={{ headerShown: false }} />
          <Stack.Screen name="return-reason" options={{ headerShown: false }} />
          <Stack.Screen name="account/index" options={{ headerShown: false }} />
          <Stack.Screen name="account/details" options={{ headerShown: false }} />
          <Stack.Screen name="account/settings" options={{ headerShown: false }} />
        </Stack>
        <PickupDrawerHost />
        <WarmAssets />
        </CartProvider>
        </LanguageProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
