import React from "react";
import { describe, it, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ErpProvider } from "@/context/ErpContext";
import { ErpRole } from "@/lib/rbac";
import DashboardPage from "@/app/dashboard/page";
import HomePage from "@/app/page";
import SettingsPage from "@/app/settings/page";
import VendorsPage from "@/app/procurement/vendors/page";
import { TopHeader } from "@/components/shell/TopHeader";
import { AiCopilotDrawer } from "@/components/copilot/AiCopilotDrawer";

function renderWithErp(ui: React.ReactNode, initialRole: ErpRole = "ERP Administrator") {
  const queryClient = new QueryClient();
  return render(
    <QueryClientProvider client={queryClient}>
      <ErpProvider initialRole={initialRole} initialAuthenticated={true}>
        {ui}
      </ErpProvider>
    </QueryClientProvider>
  );
}

describe("EnterpriseX ERP Frontend", () => {
  it("renders Executive Dashboard KPIs and authenticated role badge (Main Success Path)", () => {
    renderWithErp(
      <>
        <TopHeader onOpenMobileMenu={() => {}} />
        <DashboardPage />
      </>
    );

    expect(screen.getByText("Executive Overview")).toBeInTheDocument();
    expect(screen.getByText("Cash Position")).toBeInTheDocument();
    expect(screen.getByText("Open Purchase Orders")).toBeInTheDocument();
    expect(screen.getByText("Inventory Valuation")).toBeInTheDocument();
    expect(screen.getByText("Revenue vs. Procurement Spend")).toBeInTheDocument();
    expect(screen.getByTestId("active-role-badge")).toHaveTextContent(
      "ERP Administrator"
    );
  });

  it("enforces role/permission boundary for non-admin roles", () => {
    renderWithErp(<SettingsPage />, "Sales User");

    expect(screen.getByTestId("access-denied")).toBeInTheDocument();
    expect(screen.getByText("Role Access Restricted")).toBeInTheDocument();
    expect(screen.getByText("Sales User")).toBeInTheDocument();
  });

  it("displays Zod inline validation errors on invalid Vendor form submission", () => {
    renderWithErp(<VendorsPage />, "Procurement Officer");

    fireEvent.click(screen.getByRole("button", { name: /New Vendor/i }));
    expect(screen.getByRole("dialog", { name: /Create Vendor/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Submit Vendor/i }));

    expect(
      screen.getByText("Vendor name must be at least 2 characters.")
    ).toBeInTheDocument();
    expect(
      screen.getByText("Enter a valid billing email address.")
    ).toBeInTheDocument();
  });

  it("keeps core ERP usable when AI Copilot is disabled/offline (Failure/Degraded Path)", () => {
    renderWithErp(
      <>
        <TopHeader onOpenMobileMenu={() => {}} />
        <DashboardPage />
        <AiCopilotDrawer />
      </>
    );

    fireEvent.click(screen.getByLabelText("Toggle AI Copilot"));
    expect(screen.getByTestId("ai-copilot-drawer")).toBeInTheDocument();

    const aiToggle = screen.getByLabelText("AI Provider Enabled");
    fireEvent.click(aiToggle);

    expect(screen.getByTestId("ai-offline-banner")).toBeInTheDocument();
    expect(screen.getByText("AI Copilot Offline")).toBeInTheDocument();
    expect(screen.getByText("Cash Position")).toBeInTheDocument();
  });

  it("renders public EnterpriseX overview at / with Sign in and Sign up when unauthenticated", () => {
    const queryClient = new QueryClient();
    render(
      <QueryClientProvider client={queryClient}>
        <ErpProvider initialAuthenticated={false}>
          <TopHeader onOpenMobileMenu={() => {}} />
          <HomePage />
        </ErpProvider>
      </QueryClientProvider>
    );

    expect(screen.getByText("EnterpriseX Overview")).toBeInTheDocument();
    expect(screen.getAllByText("Sign in").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Sign up").length).toBeGreaterThan(0);
  });
});
