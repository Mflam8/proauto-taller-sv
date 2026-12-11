import React from "react";
import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import {
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  useSidebar,
} from "@/components/ui/sidebar";
import { puede, puedeVerPagina, esDueno } from "@/lib/permissions";

export default function SidebarNav({ items, usuarioVista, miRol, pathname }) {
  const { setOpenMobile } = useSidebar();

  const visibles = items.filter((item) => {
    if (!puedeVerPagina(usuarioVista, item.url.slice(1))) return false;
    if (item.soloDueno && !esDueno(usuarioVista)) return false;
    if (item.caps && !item.caps.some((c) => puede(usuarioVista, c))) return false;
    if (item.roles && miRol !== "admin" && !item.roles.includes(miRol)) return false;
    return true;
  });

  return (
    <SidebarMenu>
      {visibles.map((item) => {
        const isActive = pathname === item.url;
        return (
          <SidebarMenuItem key={item.title}>
            <SidebarMenuButton
              asChild
              className={`
                group relative overflow-hidden rounded-xl mb-1 transition-all duration-300
                ${isActive
                  ? 'bg-gradient-to-r from-[#E31E24] to-[#B71C1C] text-white shadow-md'
                  : 'hover:bg-gray-50 text-gray-700'
                }
              `}
            >
              <Link
                to={item.url}
                onClick={() => setOpenMobile(false)}
                className="flex items-center gap-3 px-4 py-3"
              >
                <item.icon className={`w-5 h-5 shrink-0 transition-transform duration-300 ${isActive ? 'scale-110' : 'group-hover:scale-110'}`} />
                <span className="min-w-0 truncate font-medium text-sm">{item.title}</span>
                {isActive && (
                  <ChevronRight className="w-4 h-4 ml-auto shrink-0" />
                )}
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        );
      })}
    </SidebarMenu>
  );
}