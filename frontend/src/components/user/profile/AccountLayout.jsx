
import AccountSidebar from "./AccountSidebar";
import Breadcrumbs from "../../common/Breadcrumbs";

const AccountLayout = ({
    breadcrumb,
    heading,
    description,
    children,
}) => {
    return (
        <div className="min-h-screen bg-[#f8f8f8]">

            {/* Account Header */}
            <section className="border-b border-gray-200 bg-white px-6 py-8 lg:px-10">
                <div className="mx-auto max-w-7xl">

                    <Breadcrumbs
                        items={[
                            { label: "Home", to: "/" },
                            { label: "My Account", to: "/account/profile" },
                            ...(breadcrumb ? [{ label: breadcrumb }] : []),
                        ]}
                    />

                    <h1 className="font-heading text-4xl font-bold uppercase tracking-tight md:text-5xl">
                        My Account
                    </h1>

                    <p className="mt-2 text-sm text-gray-600">
                        Manage your personal information and account settings.
                    </p>
                </div>
            </section>

            {/* Account Content */}
            <section className="px-6 py-12 lg:px-10 lg:py-14">
                <div className="mx-auto grid max-w-7xl grid-cols-1 gap-6 lg:grid-cols-[250px_1fr]">

                    <AccountSidebar />

                    {/* Main Content */}
                    <main className="min-w-0 border border-gray-200 bg-white p-6 md:p-8">

                        {/* Section Header */}
                        <div className="border-b border-gray-200 pb-6">
                            <h2 className="font-heading text-2xl font-bold uppercase tracking-tight">
                                {heading}
                            </h2>

                            <p className="mt-2 text-sm text-gray-600">
                                {description}
                            </p>
                        </div>

                        {children}

                    </main>
                </div>
            </section>
        </div>
    );
};

export default AccountLayout;
