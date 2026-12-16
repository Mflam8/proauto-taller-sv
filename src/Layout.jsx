import React, { useState, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { createPageUrl } from "@/utils";
import SidebarNav from "@/components/layout/SidebarNav";
import EstadoConexion from "@/components/offline/EstadoConexion";
import { useSincronizacionAutomatica } from "@/hooks/useOffline";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import {
  LayoutDashboard,
  Users,
  Car,
  FileText,
  ClipboardList,
  Camera,
  Package,
  Truck,
  DollarSign,
  BarChart3,
  Settings,
  Menu,
  X,
  LogOut,
  FolderOpen,
  LayoutGrid,
  Receipt,
  ShieldCheck,
  Clock,
  Wallet,
  MessageSquare
} from "lucide-react";
import {
  esDueno, puedeVerPagina, paginaInicio, nombrePerfil, rolEfectivo,
  PERFILES_ACCESO, leerPerfilSimulado, guardarPerfilSimulado, usuarioSimulado,
} from "@/lib/permissions";
import { Navigate } from "react-router-dom";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarFooter,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import BottomNav from "@/components/tecnico/BottomNav";

const navigationItems = [
  { title: "Mi Taller", url: "/MiTaller", icon: Clock },
  {
    title: "Tablero Diario",
    url: "/OperacionDiaria",
    icon: LayoutGrid,
    roles: ["admin"],
  },
  {
    title: "Dashboard",
    url: createPageUrl("Dashboard"),
    icon: LayoutDashboard,
    roles: ["admin"],
    caps: ["ver_dashboard"],
  },
  {
    title: "Clientes",
    url: createPageUrl("Clientes"),
    icon: Users,
    roles: ["admin", "jefe_taller"],
    caps: ["gestionar_clientes"],
  },
  {
    title: "Vehículos",
    url: createPageUrl("Vehiculos"),
    icon: Car,
    roles: ["admin", "jefe_taller"],
    caps: ["gestionar_clientes"],
  },
  {
    title: "Cotizaciones",
    url: createPageUrl("Cotizaciones"),
    icon: FileText,
    roles: ["admin", "jefe_taller"],
    caps: ["asignar_trabajos"],
  },
  {
    title: "Órdenes de Trabajo",
    url: createPageUrl("OrdenesTrabajos"),
    icon: ClipboardList,
    roles: ["admin", "jefe_taller"],
    caps: ["ver_ordenes"],
  },
  {
    title: "Inspecciones",
    url: createPageUrl("Inspecciones"),
    icon: Camera,
  },
  {
    title: "Inventario",
    url: createPageUrl("Inventario"),
    icon: Package,
    roles: ["admin", "jefe_taller"],
  },
  {
    title: "Proveedores",
    url: createPageUrl("Proveedores"),
    icon: Truck,
    roles: ["admin", "jefe_taller"],
  },
  {
    title: "Facturación",
    url: createPageUrl("Facturacion"),
    icon: DollarSign,
    roles: ["admin", "jefe_taller"],
    caps: ["crear_facturas", "editar_facturas", "registrar_cobros"],
  },
  {
    title: "Empleados",
    url: createPageUrl("Empleados"),
    icon: Users,
    roles: ["admin"],
    caps: ["gestionar_empleados"],
  },
  {
    title: "Expedientes",
    url: "/Expedientes",
    icon: FolderOpen,
  },
  {
    title: "Reportes",
    url: createPageUrl("Reportes"),
    icon: BarChart3,
    roles: ["admin", "recepcion_cobros"],
  },
  {
    title: "Informe Remesas",
    url: "/InformeRemesas",
    icon: Receipt,
    roles: ["admin", "recepcion_cobros"],
  },
  {
    title: "Gastos",
    url: "/Gastos",
    icon: Wallet,
    roles: ["admin"],
  },
  {
    title: "Mensajes web",
    url: "/MensajesWeb",
    icon: MessageSquare,
    roles: ["admin"],
  },
  {
    title: "Control Interno",
    url: "/ControlFacturas",
    icon: ShieldCheck,
    soloDueno: true,
  },
];

export default function Layout({ children, currentPageName }) {
  const location = useLocation();
  // Sincroniza sola lo que se guardó sin conexión al recuperar el internet.
  useSincronizacionAutomatica();
  const { user: usuarioVerificado, navigateToLogin } = useAuth();
  const [user, setUser] = useState(usuarioVerificado);
  const [estadoAcceso, setEstadoAcceso] = useState(usuarioVerificado ? "listo" : "entrar");
  const [intentoAcceso, setIntentoAcceso] = useState(0);
  // Vista previa de perfiles: solo Super Admin, afecta lo que se ve en pantalla (los permisos reales no cambian).
  const perfilSimulado = esDueno(user) ? leerPerfilSimulado() : null;
  const usuarioVista = perfilSimulado ? usuarioSimulado(user, perfilSimulado) : user;
  const miRol = rolEfectivo(usuarioVista);
  // En el teléfono el técnico usa una barra inferior fija en lugar del menú lateral.
  const vistaTecnico = miRol === "tecnico";

  useEffect(() => {
    if (currentPageName === "SitioWeb") return;
    let activo = true;
    let ocupado = false;
    let limite;
    const loadUser = async () => {
      if (ocupado) return;
      ocupado = true;
      try {
        const currentUser = await Promise.race([
          base44.auth.me(),
          new Promise((_, rechazar) => {
            limite = setTimeout(() => rechazar(new Error("Tiempo de espera agotado")), 10000);
          }),
        ]);
        if (!activo) return;
        setUser(currentUser || null);
        setEstadoAcceso(currentUser ? "listo" : "entrar");
      } catch (error) {
        if (!activo) return;
        const status = Number(error?.status || error?.response?.status);
        setUser(null);
        setEstadoAcceso(status === 401 || status === 403 ? "entrar" : "error");
      } finally {
        clearTimeout(limite);
        ocupado = false;
      }
    };
    // La sesión que ya verificó la app sirve para entrar sin pedirla otra vez.
    if (!usuarioVerificado && intentoAcceso === 0) return;
    if (intentoAcceso > 0) loadUser();
    const timer = setInterval(loadUser, 30000);
    return () => { activo = false; clearInterval(timer); clearTimeout(limite); };
  }, [currentPageName, intentoAcceso, usuarioVerificado]);

  const handleLogout = async () => {
    await base44.auth.logout();
  };

  // Si es la página pública (SitioWeb), mostrar sin layout
  if (currentPageName === "SitioWeb") {
    return <>{children}</>;
  }

  if (!user) {
    return (
      <main className="mx-auto w-full max-w-md space-y-4 px-5 py-10">
        <p className="text-sm font-bold text-red-800">PROAUTO TALLER</p>
        <h1 className="text-2xl font-bold text-gray-950">
          {estadoAcceso === "verificando" ? "Verificando tu acceso…" : estadoAcceso === "entrar" ? "Entrá a PROAUTO" : "No pudimos verificar tu acceso"}
        </h1>
        <p className="text-sm text-gray-700">
          {estadoAcceso === "entrar" ? "Iniciá sesión con el correo que usás para entrar a PROAUTO." : "Si ya iniciaste sesión, podés volver a intentar."}
        </p>
        <div className="grid gap-2 sm:grid-cols-2">
          <Button className="min-h-12 bg-red-800 text-white hover:bg-red-900" onClick={navigateToLogin}>Iniciar sesión</Button>
          {estadoAcceso !== "entrar" && (
            <Button className="min-h-12" variant="outline" disabled={estadoAcceso === "verificando"}
              onClick={() => { setEstadoAcceso("verificando"); setIntentoAcceso((n) => n + 1); }}>Volver a intentar</Button>
          )}
        </div>
      </main>
    );
  }
  if (user.perfil_acceso === "sin_acceso") return <div className="p-6 space-y-4"><h1 className="text-xl font-bold">Acceso no habilitado</h1><p>{user.error_acceso || "Solicita a gerencia que revise tu perfil de empleado."}</p><Button onClick={handleLogout}>Cerrar sesión</Button></div>;
  if (currentPageName === "Home" || !puedeVerPagina(usuarioVista, currentPageName)) return <Navigate to={paginaInicio(usuarioVista)} replace />;
  return (
    <SidebarProvider>
      <style>{`
        :root {
          --color-primary: #E31E24;
          --color-primary-dark: #B71C1C;
          --color-secondary: #1A1A1A;
          --color-gray-dark: #424242;
          --color-gray-medium: #757575;
          --color-gray-light: #BDBDBD;
          --color-background: #F5F5F5;
        }
      `}</style>
      
      <div className="min-h-screen flex w-full bg-[#F5F5F5]">
        <Sidebar className="border-r border-gray-200 bg-white">
          <SidebarHeader className="border-b border-gray-100 p-6">
            <div className="flex items-center gap-3">
              <div className="flex items-center justify-center">
                <div className="relative">
                  <div className="absolute inset-0 bg-gradient-to-br from-[#E31E24] to-[#B71C1C] rounded-lg blur-sm opacity-75"></div>
                  <div className="relative bg-gradient-to-br from-[#E31E24] to-[#B71C1C] rounded-lg p-2 shadow-lg">
                    <Car className="w-6 h-6 text-white" />
                  </div>
                </div>
              </div>
              <div>
                <h2 className="font-bold text-lg text-gray-900">PROAUTO</h2>
                <p className="text-xs text-[#E31E24] font-semibold">Taller SV</p>
              </div>
            </div>
          </SidebarHeader>
          
          <SidebarContent className="p-2">
            <SidebarGroup>
              <SidebarGroupLabel className="text-xs font-semibold text-gray-500 uppercase tracking-wider px-3 py-3">
                Navegación
              </SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarNav
                  items={navigationItems}
                  usuarioVista={usuarioVista}
                  miRol={miRol}
                  pathname={location.pathname}
                />
              </SidebarGroupContent>
            </SidebarGroup>
          </SidebarContent>

          <SidebarFooter className="border-t border-gray-100 p-4">
            <div className="space-y-3">
              <EstadoConexion />
              {user && (
                <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-xl">
                  <div className="w-10 h-10 bg-gradient-to-br from-[#E31E24] to-[#B71C1C] rounded-full flex items-center justify-center shadow-md">
                    <span className="text-white font-bold text-sm">
                      {user.full_name?.charAt(0)?.toUpperCase() || 'U'}
                    </span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-gray-900 text-sm truncate">
                      {user.full_name || 'Usuario'}
                    </p>
                    <p className="text-xs text-gray-500 truncate">
                      {perfilSimulado ? `Vista: ${nombrePerfil(usuarioVista)}` : nombrePerfil(user)}
                    </p>
                  </div>
                </div>
              )}
              {esDueno(user) && (
                <div>
                  <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1 px-1">
                    Vista previa de perfiles
                  </p>
                  <Select
                    value={perfilSimulado || "real"}
                    onValueChange={(v) => {
                      guardarPerfilSimulado(v === "real" ? null : v);
                      window.location.reload();
                    }}
                  >
                    <SelectTrigger className="h-9 text-sm w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="real">Mi cuenta (Super Admin)</SelectItem>
                      {PERFILES_ACCESO.filter((p) => p.value !== "sin_acceso").map((p) => (
                        <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
              <Button
                variant="ghost"
                onClick={handleLogout}
                className="w-full justify-start gap-2 text-gray-600 hover:text-[#E31E24] hover:bg-red-50 rounded-xl transition-all duration-300"
              >
                <LogOut className="w-4 h-4" />
                <span className="text-sm font-medium">Cerrar Sesión</span>
              </Button>
            </div>
          </SidebarFooter>
        </Sidebar>

        <main className="flex min-w-0 flex-1 flex-col bg-[#F5F5F5]">
          <header className="border-b border-gray-200 bg-white px-3 py-2 shadow-sm lg:hidden">
            <div className="flex items-center gap-2">
              <SidebarTrigger className="h-11 w-11 shrink-0 rounded-xl text-gray-700 hover:bg-gray-100" />
              <div className="min-w-0 flex-1 leading-tight">
                <p className="truncate text-sm font-bold text-gray-900">PROAUTO Taller SV</p>
                <p className="truncate text-[11px] font-medium text-[#E31E24]">{nombrePerfil(usuarioVista)}</p>
              </div>
              {!vistaTecnico && puedeVerPagina(usuarioVista, "Expedientes") && (
                <Link
                  to="/Expedientes"
                  className="flex h-11 shrink-0 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#E31E24] to-[#B71C1C] px-3 text-sm font-semibold text-white shadow-sm active:opacity-90"
                >
                  <FolderOpen className="h-4 w-4" /> Expedientes
                </Link>
              )}
            </div>
            <div className="mt-1.5 empty:hidden">
              <EstadoConexion compacto />
            </div>
          </header>

          <div className={`flex-1 overflow-auto ${vistaTecnico ? "pb-24 lg:pb-0" : ""}`}>
            {children}
          </div>
        </main>
        {vistaTecnico && <BottomNav />}
      </div>
    </SidebarProvider>
  );
}