"use client"

import * as React from "react"
import { ChevronsUpDown, GalleryVerticalEnd } from "lucide-react"

import {
  SidebarMenu,
  SidebarMenuItem,
} from "@/components/ui/sidebar"
import { Button } from "../ui/button"

export function VersionSwitcher() {
  return (
    <SidebarMenu>
      <SidebarMenuItem>
            <Button
              size="lg"
              className="flex items-center gap-2 w-full py-6"
            >
              <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
                <GalleryVerticalEnd className="size-6" />
              </div>
              <span className="font-bold text-xs">Databases</span>
              <ChevronsUpDown className="ml-auto" />
            </Button>
      </SidebarMenuItem>
    </SidebarMenu>
  )
}
