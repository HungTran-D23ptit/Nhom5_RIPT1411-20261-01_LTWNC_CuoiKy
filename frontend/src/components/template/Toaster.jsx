import { Toaster as SonnerToaster } from "sonner";
import { defaultTheme } from "configs/theme.config";
import { useThemeContext } from "app/contexts/theme/context";

export default function Toaster() {
  const { isDark, notification } = useThemeContext();

  return (
    <SonnerToaster
      theme={isDark ? "dark" : "light"}
      offset="16px"
      position={notification?.position || defaultTheme?.notification?.position || "bottom-right"}
      expand={
        notification?.isExpanded || defaultTheme?.notification?.isExpanded
      }
      visibleToasts={
        notification?.visibleToasts || defaultTheme?.notification?.visibleToasts || 4
      }
      richColors
      closeButton
    />
  );
}
