import { HomeSoundtrack } from "./home-soundtrack";
import { useEffect, useMemo, type ComponentType, type ReactNode } from "react";
import {
  Admin, BooleanField, BooleanInput, Create, CreateButton, CustomRoutes, DataTable, DeleteButton,
  Edit, EditButton, FileField, FileInput, HttpError, ImageField, List, NumberInput, Resource,
  SimpleForm, TextInput, TopToolbar, SaveButton, Toolbar, defaultDataProvider,
  required, type AuthProvider, type DataProvider, type RaRecord, type CreateParams, type DeleteParams,
  type GetListParams, type GetOneParams, type UpdateParams,
} from "react-admin";
import { Route, useLocation, useNavigate } from "react-router-dom";
import type { DashboardSection, User } from "./types";

type AdminRoute = { key: DashboardSection; label: string };

const ilustreTheme = {
  typography: { fontFamily: '"Montserrat Variable", Montserrat, Arial, sans-serif' },
  shape: { borderRadius: 6 },
  palette: {
    primary: { main: "#a64100", contrastText: "#fff" },
    secondary: { main: "#ff6a00", contrastText: "#0b0b0b" },
    background: { default: "#f6f4ef", paper: "#fffdf9" },
    text: { primary: "#0b0b0b", secondary: "#4e5051" },
  },
};

const base = "/api/admin/client-logos";

async function logoRequest<T>(path = "", method = "GET", data?: unknown): Promise<T> {
  const response = await fetch(base + path, {
    method,
    credentials: "same-origin",
    headers: method === "GET" ? {} : { "Content-Type": "application/json" },
    body: method === "GET" ? undefined : JSON.stringify(data ?? {}),
  });
  const result = await response.json() as T & { error?: string; message?: string };
  if (!response.ok) throw new HttpError(result.error ?? result.message ?? "Não foi possível concluir a operação.", response.status);
  return result;
}

async function logoPayload(data: Partial<RaRecord>) {
  const { name, href, position, visible, updated_at, upload } = data;
  const file = upload?.rawFile;
  const encoded = file instanceof File
    ? await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error("Não foi possível ler o arquivo."));
        reader.readAsDataURL(file);
      })
    : undefined;
  return { name, href, position, visible, updated_at, upload: encoded };
}

const logoProvider: DataProvider = {
  ...defaultDataProvider,
  getList: async <RecordType extends RaRecord,>(_resource: string, { pagination, sort }: GetListParams) => {
    const { items } = await logoRequest<{ items: RecordType[] }>();
    const { page, perPage } = pagination ?? { page: 1, perPage: 25 };
    if (sort?.order === "DESC") items.reverse();
    return { data: items.slice((page - 1) * perPage, page * perPage), total: items.length };
  },
  getOne: async <RecordType extends RaRecord,>(_resource: string, { id }: GetOneParams<RecordType>) =>
    ({ data: await logoRequest<RecordType>("/" + encodeURIComponent(id)) }),
  create: async <RecordType extends Omit<RaRecord, "id">, ResultRecordType extends RaRecord>(
    _resource: string, { data }: CreateParams<RecordType>,
  ) => ({ data: await logoRequest<ResultRecordType>("", "POST", await logoPayload(data)) }),
  update: async <RecordType extends RaRecord,>(_resource: string, { id, data }: UpdateParams<RecordType>) =>
    ({ data: await logoRequest<RecordType>("/" + encodeURIComponent(id), "PUT", await logoPayload(data)) }),
  delete: async <RecordType extends RaRecord,>(_resource: string, { id }: DeleteParams<RecordType>) =>
    ({ data: await logoRequest<RecordType>("/" + encodeURIComponent(id), "DELETE") }),
};

const logoInputs = (creating: boolean) => (
  <>
    <TextInput source="name" label="Nome do cliente" validate={required("Informe o nome.")} fullWidth />
    <TextInput source="href" label="Site do cliente (HTTPS)" fullWidth />
    <NumberInput source="position" label="Posição" min={0} max={9999} step={1} helperText="Os menores números aparecem primeiro." />
    <BooleanInput source="visible" label="Exibir na landing page" />
    {!creating && <ImageField source="image" sx={{ "& img": { maxWidth: 160, maxHeight: 80, objectFit: "contain" } }} />}
    <FileInput source="upload" label={creating ? "Arquivo da logomarca" : "Substituir imagem"}
      accept={{ "image/png": [".png"], "image/webp": [".webp"], "image/jpeg": [".jpg", ".jpeg"] }}
      maxSize={600_000} multiple={false} validate={creating ? required("Selecione uma imagem.") : undefined}>
      <FileField source="src" title="title" />
    </FileInput>
  </>
);

function LogoList() {
  return (
    <List title="Logomarcas dos clientes" sort={{ field: "position", order: "ASC" }} exporter={false}
      empty={false} perPage={25} actions={<TopToolbar><CreateButton label="Nova logomarca" /></TopToolbar>}>
      <DataTable bulkActionButtons={false} rowClick="edit">
        <DataTable.Col source="image" label="Logomarca" disableSort>
          <ImageField source="image" title="name" sx={{ "& img": { maxWidth: 100, height: 44, objectFit: "contain" } }} />
        </DataTable.Col>
        <DataTable.Col source="name" label="Cliente" disableSort />
        <DataTable.Col source="position" label="Posição" />
        <DataTable.Col source="visible" label="Visível" disableSort><BooleanField source="visible" /></DataTable.Col>
        <DataTable.Col disableSort><EditButton label="Editar" /></DataTable.Col>
      </DataTable>
    </List>
  );
}

function LogoCreate() {
  return <Create title="Nova logomarca" redirect="list"><SimpleForm defaultValues={{ position: 0, visible: false }}>{logoInputs(true)}</SimpleForm></Create>;
}

function LogoEdit() {
  return (
    <Edit title="Editar logomarca" mutationMode="pessimistic" redirect="list" actions={<TopToolbar />}>
      <SimpleForm toolbar={<Toolbar><SaveButton label="Salvar" /><DeleteButton label="Excluir" mutationMode="pessimistic" confirmTitle="Excluir logomarca?" confirmContent="A imagem sairá do site e o registro será removido." /></Toolbar>}>
        {logoInputs(false)}
      </SimpleForm>
    </Edit>
  );
}

const Blank = () => null;

export type DashboardRouting = {
  active: DashboardSection;
  select: (route: DashboardSection) => void;
  content?: ReactNode;
};

export default function AdminFramework({
  user, onLogout, routes, Layout,
}: {
  user: User;
  onLogout: () => void;
  routes: readonly AdminRoute[];
  Layout: ComponentType<{ user: User; onLogout: () => void; routing: DashboardRouting }>;
}) {
  const auth = useMemo<AuthProvider>(() => ({
    login: async () => {},
    logout: async () => {
      await fetch("/api/logout", {
        method: "POST", credentials: "same-origin",
        headers: { "Content-Type": "application/json" }, body: "{}",
      });
      onLogout();
    },
    checkAuth: async () => {
      const response = await fetch("/api/me", { credentials: "same-origin" });
      if (!response.ok) throw new HttpError("Sessão encerrada.", response.status);
    },
    checkError: async ({ status }) => {
      if (status === 401) throw new Error("Sessão encerrada.");
    },
    getIdentity: async () => ({ id: user.id, fullName: user.name }),
    getPermissions: async () => user.role,
  }), [user, onLogout]);

  const AdminLayout = useMemo(() => function AdminLayout({ children }: { children: ReactNode }) {
    const navigate = useNavigate();
    const location = useLocation();
    const initial = new URLSearchParams(window.location.search);
    const deepLink = initial.has("arte") ? "projects" : initial.has("drive") ? "materials" : "";
    const segment = location.pathname.split("/")[1];
    const active = routes.find(route => route.key === (segment || deepLink))?.key ?? "overview";
    useEffect(() => {
      if (!segment && deepLink) navigate("/" + deepLink, { replace: true });
    }, [segment, deepLink, navigate]);
    return (
      <Layout user={user} onLogout={onLogout} routing={{
        active,
        select: key => {
          if (window.location.search && key !== active) {
            const url = new URL(window.location.href);
            url.searchParams.delete("arte");
            url.searchParams.delete("drive");
            window.history.replaceState(window.history.state, "", url);
          }
          navigate(key === "overview" ? "/" : "/" + key);
        },
        content: children,
      }} />
    );
  }, [Layout, user, onLogout, routes]);

  return (
    <Admin title="Painel Ilustre" lightTheme={ilustreTheme} defaultTheme="light" disableTelemetry authProvider={auth} dataProvider={logoProvider} loginPage={false} requireAuth dashboard={Blank} layout={AdminLayout}>
      <CustomRoutes>
        {routes.filter(route => route.key !== "overview" && route.key !== "client-logos").map(route =>
          <Route key={route.key} path={"/" + route.key} element={route.key === "home-soundtrack" ? <HomeSoundtrack /> : <Blank />} />,
        )}
      </CustomRoutes>
      {user.role === "admin" &&
        <Resource name="client-logos" options={{ label: "Logomarcas dos clientes" }} list={LogoList} create={LogoCreate} edit={LogoEdit} />}
    </Admin>
  );
}
