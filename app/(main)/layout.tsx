"use client"
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar"
import { AppSidebar } from "@/components/project/app-sidebar";
import { Separator } from "@/components/ui/separator";
import {
    Breadcrumb,
    BreadcrumbItem,
    BreadcrumbLink,
    BreadcrumbList,
    BreadcrumbPage,
    BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import useActiveAssetsStore from "@/zustand/activeAssets";
import { usePathname, useRouter } from "next/navigation"

export default function RootLayout({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) {
    const { assets: { table, database, connection } } = useActiveAssetsStore()
const router = useRouter()
const pathname = usePathname()
    return (
        <SidebarProvider>
            <AppSidebar />
            <SidebarInset>
                <header className="flex h-16 shrink-0 items-center gap-2 px-3 border-b">
                    <SidebarTrigger />
                    <Separator orientation="vertical" className="mr-2 h-6 self-center!" />
                    <Breadcrumb>
                        <BreadcrumbList className="hidden md:flex items-center">
                            {!connection ? (
                                <BreadcrumbItem>
                                    <BreadcrumbPage className="text-muted-foreground italic">No assets selected</BreadcrumbPage>
                                </BreadcrumbItem>
                            ) : (
                                <>
                                    <BreadcrumbItem>
                                        {database ? (
                                            <BreadcrumbLink href={`/connection/${connection}/details`}>Connection {connection}</BreadcrumbLink>
                                        ) : (
                                            <BreadcrumbPage>Connection {connection}</BreadcrumbPage>
                                        )}
                                    </BreadcrumbItem>
                                    {database && (
                                        <>
                                            <BreadcrumbSeparator className="hidden md:block pb-1" />
                                            <BreadcrumbItem>
                                                {table ? (
                                                    <BreadcrumbLink href="#">{database}</BreadcrumbLink>
                                                ) : (
                                                    <BreadcrumbPage>{database}</BreadcrumbPage>
                                                )}
                                            </BreadcrumbItem>
                                        </>
                                    )}
                                    {table && (
                                        <>
                                            <BreadcrumbSeparator className="hidden md:block pb-1" />
                                            <BreadcrumbItem>
                                                <BreadcrumbPage>{table}</BreadcrumbPage>
                                            </BreadcrumbItem>
                                        </>
                                    )}
                                </>
                            )}
                        </BreadcrumbList>
                    </Breadcrumb>
                    <div className="ml-auto flex gap-2">
                        {connection && pathname !== `/connection/${connection}/edit` && pathname !== `/connection/${connection}/details` && (
                            <button className="bg-primary text-primary-foreground px-4 py-2 rounded-md text-xs" onClick={() => router.push(`/connection/${connection}/edit`)}>Edit Connection</button>
                        )}
                        {pathname !== `/connection/new` && (
                            <button className="bg-primary text-primary-foreground px-4 py-2 rounded-md text-xs" onClick={() => router.push("/connection/new")}>New Connection</button>
                        )}
                    </div>
                </header>
                <div className="p-4">
                    {children}
                </div>
            </SidebarInset>
        </SidebarProvider>
    );
}
