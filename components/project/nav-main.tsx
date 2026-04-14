"use client"
import { useState } from 'react'
import { ChevronRight, Database, Table, Server, Plus } from 'lucide-react'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
} from '@/components/ui/sidebar'
import { useGetConnectionsQuery, useLazyGetDatabasesQuery, useLazyGetTablesQuery, type GetConnectionsResponse } from '@/redux/store/api/connections';
import useActiveAssetsStore from '@/zustand/activeAssets';
import { useRouter } from 'next/navigation';


// --- Tables sub-list ---
function TablesList({ connectionId, database }: { connectionId: number; database: string }) {
  const router = useRouter()
  const [getTables, { data, isLoading }] = useLazyGetTablesQuery()

  const handleOpen = (open: boolean) => {
    if (open) getTables({ id: connectionId, database })
  }

  const { setAssets } = useActiveAssetsStore()

  return (
    <Collapsible onOpenChange={handleOpen} className="group/table-collapsible">
      <SidebarMenuSubItem>
        <CollapsibleTrigger asChild>
          <SidebarMenuSubButton>
            <Database className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{database}</span>
            <ChevronRight className="ml-auto h-3.5 w-3.5 shrink-0 transition-transform duration-200 group-data-[state=open]/table-collapsible:rotate-90" />
          </SidebarMenuSubButton>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <SidebarMenuSub>
            {isLoading && (
              <SidebarMenuSubItem>
                <SidebarMenuSubButton >
                  <span className="text-muted-foreground text-xs">Loading tables...</span>
                </SidebarMenuSubButton>
              </SidebarMenuSubItem>
            )}
            {data?.tables.map((table: string) => (
              <SidebarMenuSubItem key={table}>
                <SidebarMenuSubButton onClick={() => setAssets({ table, database, connection: connectionId })} className='cursor-pointer'>
                  <Table className="h-3 w-3 shrink-0" />
                  <span className="truncate">{table}</span>
                </SidebarMenuSubButton>
              </SidebarMenuSubItem>
            ))}
            {data?.tables.length === 0 && (
              <SidebarMenuSubItem>
                <SidebarMenuSubButton className='cursor-auto'>
                  <span className="text-muted-foreground text-xs">No tables found</span>
                </SidebarMenuSubButton>
              </SidebarMenuSubItem>
            )}
            <SidebarMenuSubItem>
              <SidebarMenuSubButton className='cursor-pointer'
                onClick={() => {
                  setAssets({ table: null, database: database, connection: connectionId })
                  router.push('/new-resources?action=table')
                }}
              >
                <Plus className="h-3 w-3 shrink-0" />
                <span className="text-xs translate-y-0.5">New Table</span>
              </SidebarMenuSubButton>
            </SidebarMenuSubItem>
          </SidebarMenuSub>
        </CollapsibleContent>
      </SidebarMenuSubItem>
    </Collapsible>
  )
}

// --- Databases sub-list ---
function DatabasesList({ connectionId }: { connectionId: number }) {
  const router = useRouter()
  const [getDatabases, { data, isLoading }] = useLazyGetDatabasesQuery()
  const [fetched, setFetched] = useState(false)

  const { setAssets } = useActiveAssetsStore()

  const handleOpen = (open: boolean) => {
    if (open && !fetched) {
      getDatabases(connectionId)
      setFetched(true)
    }
  }

  return (
    <Collapsible onOpenChange={handleOpen} className="group/db-collapsible">
      <CollapsibleTrigger asChild>
        <SidebarMenuButton tooltip="Databases" className='cursor-pointer'>
          <span>Databases</span>
          <ChevronRight className="ml-auto transition-transform duration-200 group-data-[state=open]/db-collapsible:rotate-90" />
        </SidebarMenuButton>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <SidebarMenuSub>
          {isLoading && (
            <SidebarMenuSubItem>
              <SidebarMenuSubButton >
                <span className="text-muted-foreground text-xs">Loading databases...</span>
              </SidebarMenuSubButton>
            </SidebarMenuSubItem>
          )}
          {data?.databases.map((db: string) => (
            <TablesList key={db} connectionId={connectionId} database={db} />
          ))}
          {data?.databases.length === 0 && (
            <SidebarMenuSubItem>
              <SidebarMenuSubButton >
                <span className="text-muted-foreground text-xs">No databases found</span>
              </SidebarMenuSubButton>
            </SidebarMenuSubItem>
          )}
          <SidebarMenuSubItem>
            <SidebarMenuSubButton className='cursor-pointer'
              onClick={() => {
                setAssets({ database: null, connection: connectionId })
                router.push('/new-resources?action=database')
              }}>
              <Plus className="h-3 w-3 shrink-0" />
              <span className="text-xs translate-y-0.5">New Database</span>
            </SidebarMenuSubButton>
          </SidebarMenuSubItem>
        </SidebarMenuSub>
      </CollapsibleContent>
    </Collapsible>
  )
}

// --- Status dot ---
function StatusDot({ status }: { status: string }) {
  const color =
    status === 'active' ? 'bg-green-500' :
      status === 'inactive' ? 'bg-gray-400' :
        'bg-red-500'
  return <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${color}`} />
}

// --- Main sidebar group ---
export function NavMain() {
  const { data: connections, isLoading, isError } = useGetConnectionsQuery()

  return (
    <SidebarGroup>
      <SidebarGroupLabel>Connections</SidebarGroupLabel>
      <SidebarMenu>
        {isLoading && (
          <SidebarMenuItem>
            <SidebarMenuButton disabled>
              <span className="text-muted-foreground text-xs">Loading connections...</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        )}
        {isError && (
          <SidebarMenuItem>
            <SidebarMenuButton disabled>
              <span className="text-destructive text-xs">Failed to load connections</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        )}
        {
          connections?.length === 0 && (
            <SidebarMenuItem>
              <SidebarMenuButton disabled>
                <span className="text-muted-foreground text-xs">No connections found</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          )
        }
        {connections?.map((connection: GetConnectionsResponse) => (
          <Collapsible
            key={connection.id}
            asChild
            className="group/collapsible"
          >
            <SidebarMenuItem className='cursor-pointer'>
              <CollapsibleTrigger asChild>
                <SidebarMenuButton tooltip={`${connection.name} · ${connection.db_type_display}`} className='cursor-pointer'>
                  <Server className="h-4 w-4 shrink-0" />
                  <span className="truncate">{connection.name}</span>
                  <StatusDot status={connection.status} />
                  <ChevronRight className="ml-auto transition-transform duration-200 group-data-[state=open]/collapsible:rotate-90" />
                </SidebarMenuButton>
              </CollapsibleTrigger>
              <CollapsibleContent>
                <SidebarMenuSub>
                  <DatabasesList connectionId={connection.id} />
                </SidebarMenuSub>
              </CollapsibleContent>
            </SidebarMenuItem>
          </Collapsible>
        ))}
      </SidebarMenu>
    </SidebarGroup>
  )
}


// "use client"

// import { ChevronRight, type LucideIcon } from "lucide-react"

// import {
//   Collapsible,
//   CollapsibleContent,
//   CollapsibleTrigger,
// } from "@/components/ui/collapsible"
// import {
//   SidebarGroup,
//   SidebarGroupLabel,
//   SidebarMenu,
//   SidebarMenuButton,
//   SidebarMenuItem,
//   SidebarMenuSub,
//   SidebarMenuSubButton,
//   SidebarMenuSubItem,
// } from "@/components/ui/sidebar"

// export function NavMain({
//   items,
// }: {
//   items: {
//     title: string
//     url: string
//     icon?: LucideIcon
//     isActive?: boolean
//     items?: {
//       title: string
//       url: string
//     }[]
//   }[]
// }) {
//   return (
//     <SidebarGroup>
//       <SidebarGroupLabel>Connections</SidebarGroupLabel>
//       <SidebarMenu>
//         {items.map((item) => (
//           <Collapsible
//             key={item.title}
//             asChild
//             defaultOpen={item.isActive}
//             className="group/collapsible"
//           >
//             <SidebarMenuItem>
//               <CollapsibleTrigger asChild>
//                 <SidebarMenuButton tooltip={item.title}>
//                   {item.icon && <item.icon />}
//                   <span>{item.title}</span>
//                   <ChevronRight className="ml-auto transition-transform duration-200 group-data-[state=open]/collapsible:rotate-90" />
//                 </SidebarMenuButton>
//               </CollapsibleTrigger>
//               <CollapsibleContent>
//                 <SidebarMenuSub>
//                   {item.items?.map((subItem) => (
//                     <SidebarMenuSubItem key={subItem.title}>
//                       <SidebarMenuSubButton asChild>
//                         <a href={subItem.url}>
//                           <span>{subItem.title}</span>
//                         </a>
//                       </SidebarMenuSubButton>
//                     </SidebarMenuSubItem>
//                   ))}
//                 </SidebarMenuSub>
//               </CollapsibleContent>
//             </SidebarMenuItem>
//           </Collapsible>
//         ))}
//       </SidebarMenu>
//     </SidebarGroup>
//   )
// }
