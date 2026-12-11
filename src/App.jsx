import './App.css'
import { Toaster } from "@/components/ui/toaster"
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClientInstance } from '@/lib/query-client'
import VisualEditAgent from '@/lib/VisualEditAgent'
import NavigationTracker from '@/lib/NavigationTracker'
import { pagesConfig } from './pages.config'
import { BrowserRouter as Router, Route, Routes } from 'react-router-dom';
import PageNotFound from './lib/PageNotFound';
import { AuthProvider, useAuth } from '@/lib/AuthContext';
import UserNotRegisteredError from '@/components/UserNotRegisteredError';
import Acerca from './pages/Acerca';
import Contacto from './pages/Contacto';
import Empleados from './pages/Empleados';
import Expedientes from './pages/Expedientes';
import ExpedienteVista from './pages/ExpedienteVista';
import Inspecciones from './pages/Inspecciones';
import LinkTree from './pages/LinkTree';
import OrdenesTrabajos from './pages/OrdenesTrabajos';
import InformeRemesas from './pages/InformeRemesas';
import OperacionDiaria from './pages/OperacionDiaria';
import ControlFacturas from './pages/ControlFacturas';
import Gastos from './pages/Gastos';
import MiTaller from './pages/MiTaller';
import MisTrabajos from './pages/MisTrabajos';
import MensajesWeb from './pages/MensajesWeb';

const { Pages, Layout, mainPage } = pagesConfig;
const mainPageKey = mainPage ?? Object.keys(Pages)[0];
const MainPage = mainPageKey ? Pages[mainPageKey] : <></>;

const LayoutWrapper = ({ children, currentPageName }) => Layout ?
  <Layout currentPageName={currentPageName}>{children}</Layout>
  : <>{children}</>;

const AuthenticatedApp = () => {
  const { isLoadingAuth, isLoadingPublicSettings, authError, isAuthenticated, navigateToLogin } = useAuth();

  // Show loading spinner while checking app public settings or auth
  if (isLoadingPublicSettings || isLoadingAuth) {
    return (
      <div className="fixed inset-0 flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin"></div>
      </div>
    );
  }

  // Handle authentication errors
  if (authError) {
    if (authError.type === 'user_not_registered') {
      return <UserNotRegisteredError />;
    } else if (authError.type === 'auth_required') {
      // Redirect to login automatically
      navigateToLogin();
      return null;
    }
  }

  // Render the main app
  return (
    <Routes>
      <Route path="/" element={
        <LayoutWrapper currentPageName={mainPageKey}>
          <MainPage />
        </LayoutWrapper>
      } />
      {Object.entries(Pages).map(([path, Page]) => (
        <Route
          key={path}
          path={`/${path}`}
          element={
            <LayoutWrapper currentPageName={path}>
              <Page />
            </LayoutWrapper>
          }
        />
      ))}
      <Route path="/Acerca" element={<Acerca />} />
      <Route path="/Contacto" element={<Contacto />} />
      <Route path="/Empleados" element={<LayoutWrapper currentPageName="Empleados"><Empleados /></LayoutWrapper>} />
      <Route path="/Expedientes" element={<LayoutWrapper currentPageName="Expedientes"><Expedientes /></LayoutWrapper>} />
      <Route path="/Expedientes/:id" element={<LayoutWrapper currentPageName="Expedientes"><ExpedienteVista /></LayoutWrapper>} />
      <Route path="/Inspecciones" element={<LayoutWrapper currentPageName="Inspecciones"><Inspecciones /></LayoutWrapper>} />
      <Route path="/links" element={<LinkTree />} />
      <Route path="/OrdenesTrabajos" element={<LayoutWrapper currentPageName="OrdenesTrabajos"><OrdenesTrabajos /></LayoutWrapper>} />
      <Route path="/InformeRemesas" element={<LayoutWrapper currentPageName="InformeRemesas"><InformeRemesas /></LayoutWrapper>} />
      <Route path="/ControlFacturas" element={<LayoutWrapper currentPageName="ControlFacturas"><ControlFacturas /></LayoutWrapper>} />
      <Route path="/Gastos" element={<LayoutWrapper currentPageName="Gastos"><Gastos /></LayoutWrapper>} />
      <Route path="/MensajesWeb" element={<LayoutWrapper currentPageName="MensajesWeb"><MensajesWeb /></LayoutWrapper>} />
      <Route path="/MiTaller" element={<LayoutWrapper currentPageName="MiTaller"><MiTaller /></LayoutWrapper>} />
      <Route path="/MisTrabajos" element={<LayoutWrapper currentPageName="MisTrabajos"><MisTrabajos /></LayoutWrapper>} />
      <Route path="/OperacionDiaria" element={<LayoutWrapper currentPageName="OperacionDiaria"><OperacionDiaria /></LayoutWrapper>} />
      <Route path="*" element={<PageNotFound />} />
    </Routes>
  );
};


function App() {

  return (
    <AuthProvider>
      <QueryClientProvider client={queryClientInstance}>
        <Router>
          <NavigationTracker />
          <AuthenticatedApp />
        </Router>
        <Toaster />
        <VisualEditAgent />
      </QueryClientProvider>
    </AuthProvider>
  )
}

export default App