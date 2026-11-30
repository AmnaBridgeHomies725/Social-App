import type { QueryClient } from "@tanstack/react-query";
import {
	createRootRouteWithContext,
	HeadContent,
	Link,
	Outlet,
	redirect,
	Scripts,
	useRouterState,
} from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import Sidebar from "../components/SideBar";
import { apiFetch } from "../lib/api";
import appCss from "../styles.css?url";

const publicPaths = ["/login", "/register"];
type Session = { id: string; name: string; email: string };
const ReactQueryDevtools = import.meta.env.DEV
	? lazy(() =>
			import("@tanstack/react-query-devtools").then((module) => ({
				default: module.ReactQueryDevtools,
			})),
		)
	: null;

export const Route = createRootRouteWithContext<{
	queryClient: QueryClient;
}>()({
	head: () => ({
		meta: [
			{ charSet: "utf-8" },
			{
				name: "viewport",
				content: "width=device-width, initial-scale=1.0",
			},
			{ title: "Social App" },
		],
		links: [{ rel: "stylesheet", href: appCss }],
	}),
	notFoundComponent: NotFound,
	ssr: false,
	beforeLoad: async ({ location }) => {
		const session = await apiFetch<Session | null>("/session");

		if (!session && !publicPaths.includes(location.pathname)) {
			throw redirect({ to: "/login" });
		}

		return { user: session };
	},
	component: RootComponent,
	shellComponent: RootDocument,
});

function RootComponent() {
	return (
		<>
			<Outlet />
			{ReactQueryDevtools && (
				<Suspense>
					<ReactQueryDevtools buttonPosition="bottom-left" />
				</Suspense>
			)}
		</>
	);
}

function NotFound() {
	return (
		<div className="mx-auto mt-16 max-w-md p-6 text-center">
			<h2 className="text-2xl font-bold">Page Not Found</h2>
			<p className="mt-2 text-sm text-muted-foreground">
				The page you are looking for does not exist.
			</p>
			<Link
				to="/"
				className="mt-4 inline-block rounded-md bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700"
			>
				Go to Home
			</Link>
		</div>
	);
}

function AppLayout({ children }: { children: React.ReactNode }) {
	const routerState = useRouterState();
	const isPublicPage = publicPaths.includes(routerState.location.pathname);

	if (isPublicPage) {
		return <main className="w-full">{children}</main>;
	}

	return (
		<div className="app-shell">
			<Sidebar />
			<main className="app-main">{children}</main>
		</div>
	);
}

function RootDocument({ children }: { children: React.ReactNode }) {
	return (
		<html lang="en" suppressHydrationWarning>
			<head>
				<HeadContent />
			</head>

			<body>
				<AppLayout>{children}</AppLayout>
				<Scripts />
			</body>
		</html>
	);
}
