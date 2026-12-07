import { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { Page, PageHeader } from "@/components/ui/page";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useTranslation } from "@/hooks/useTranslation";
import Profile from "./Profile";
import ChangePasswordForm from "@/components/settings/ChangePasswordForm";

export default function Account() {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState("profile");

  useEffect(() => {
    const tab = searchParams.get("tab");
    if (tab && ["profile", "password"].includes(tab)) {
      setActiveTab(tab);
    }
  }, [searchParams]);

  return (
    <Page width="default">
      <PageHeader title={t("common.myAccount")} description={t("common.manageAccountSettings")} />

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList>
          <TabsTrigger value="profile">
            {t("common.personalInformation")}
          </TabsTrigger>
          <TabsTrigger value="password">
            {t("auth.changePasswordTitle")}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="profile" className="mt-4 sm:mt-6">
          <Profile />
        </TabsContent>
        <TabsContent value="password" className="mt-4 sm:mt-6">
          <div className="max-w-xl">
            <ChangePasswordForm />
          </div>
        </TabsContent>
      </Tabs>
    </Page>
  );
}
