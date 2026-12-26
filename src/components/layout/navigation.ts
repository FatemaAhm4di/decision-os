import {
  BarChart3,
  LayoutDashboard,
  PanelsTopLeft,
  UserRound,
  type LucideIcon,
} from "lucide-react";

export type NavigationItem = {
  label: string;
  href: string;
  icon: LucideIcon;
};

export const navigationItems: NavigationItem[] = [
  {
    label: "Dashboard",
    href: "/",
    icon: LayoutDashboard,
  },
  {
    label: "Decisions",
    href: "/decision",
    icon: BarChart3,
  },
  {
    label: "Templates",
    href: "/templates",
    icon: PanelsTopLeft,
  },
  {
    label: "Account",
    href: "/account",
    icon: UserRound,
  },
];