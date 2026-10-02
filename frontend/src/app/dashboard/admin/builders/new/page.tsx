import { fetchPlans, fetchModuleCatalog } from "../../actions";
import { OnboardWizard } from "./onboard-wizard";

export default async function NewBuilderPage() {
  const [plans, modules] = await Promise.all([fetchPlans(), fetchModuleCatalog()]);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Onboard a New Builder</h1>
        <p className="mt-1 text-muted-foreground">
          Provision the company, its owner login, subscription plan, and ERP modules.
        </p>
      </div>
      <OnboardWizard plans={plans} modules={modules} />
    </div>
  );
}