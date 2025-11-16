// Minimal ambient module declarations for Radix UI packages used in this project
declare module "@radix-ui/react-popover" {
  import * as React from "react"
  export const Root: React.ComponentType<any>
  export const Trigger: React.ComponentType<any>
  export const Content: React.ComponentType<any>
  export const Portal: React.ComponentType<any>
  export const Arrow: React.ComponentType<any>
}

declare module "@radix-ui/react-avatar" { export const Root: any; export const Image: any; export const Fallback: any }
declare module "@radix-ui/react-checkbox" { export const Root: any; export const Indicator: any }
declare module "@radix-ui/react-dialog" { export const Root: any; export const Trigger: any; export const Content: any; export const Portal: any; export const Close: any; export const Overlay: any; export const Title: any; export const Description: any }
declare module "@radix-ui/react-dropdown-menu" { export const Root: any; export const Trigger: any; export const Content: any }
declare module "@radix-ui/react-label" { export const Root: any }
declare module "@radix-ui/react-select" {
  export const Root: any
  export const Group: any
  export const Value: any
  export const Trigger: any
  export const Content: any
  export const Label: any
  export const Item: any
  export const Separator: any
  export const ItemIndicator: any
  export const ItemText: any
  export const ScrollUpButton: any
  export const ScrollDownButton: any
  export const Viewport: any
  export const Portal: any
  export const Icon: any
}
declare module "@radix-ui/react-separator" { export const Root: any }
declare module "@radix-ui/react-slot" { export const Slot: any; export const Root: any }
declare module "@radix-ui/react-switch" { export const Root: any }
declare module "@radix-ui/react-tabs" { export const Root: any; export const List: any; export const Trigger: any; export const Content: any }
declare module "@radix-ui/react-toast" { export const Root: any; export const Provider: any; export const Title: any; export const Description: any; export const Viewport: any; export const Toast: any; export const Action: any; export const Close: any }
