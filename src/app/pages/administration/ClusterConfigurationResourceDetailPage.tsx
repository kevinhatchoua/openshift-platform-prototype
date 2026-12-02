import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import {
  Alert,
  Button,
  Content,
  DescriptionList,
  DescriptionListDescription,
  DescriptionListGroup,
  DescriptionListTerm,
  Dropdown,
  DropdownItem,
  DropdownList,
  Flex,
  Label,
  MenuToggle,
  Title,
} from "@patternfly/react-core";
import EllipsisVIcon from "@patternfly/react-icons/dist/esm/icons/ellipsis-v-icon";
import ExternalLinkAltIcon from "@patternfly/react-icons/dist/esm/icons/external-link-alt-icon";
import Breadcrumbs from "../../components/Breadcrumbs";
import FavoriteButton from "../../components/FavoriteButton";
import { ConsoleYamlEditor } from "../../components/console/ConsoleYamlEditor";
import { LightspeedConsoleClusterConfigBody } from "../../components/lightspeed/LightspeedConsoleClusterConfig";
import { useToast } from "../../contexts/ToastContext";
import {
  clusterConfigurationApiDocHref,
  clusterConfigurationDetailPath,
  clusterConfigurationListPath,
  deleteClusterConfigResource,
  findClusterConfigResource,
  isLightspeedConfigResource,
} from "./clusterConfigurationCatalog";

function ClusterConfigYaml({ kind, name, apiVersion }: { kind: string; name: string; apiVersion: string }) {
  const initialYaml = useMemo(() => {
    if (isLightspeedConfigResource(kind)) {
      return `apiVersion: ${apiVersion}
kind: Console
metadata:
  name: ${name}
spec:
  lightspeed:
    mastheadPrompt:
      enabled: true
`;
    }
    return `apiVersion: ${apiVersion}
kind: ${kind}
metadata:
  name: ${name}
spec: {}
`;
  }, [apiVersion, kind, name]);

  return (
    <ConsoleYamlEditor
      className="pf-v6-u-mt-md"
      initialYaml={initialYaml}
      downloadFileName={`${name}-${kind}.yaml`}
      ariaLabel={`${kind} YAML`}
    />
  );
}

export default function ClusterConfigurationResourceDetailPage() {
  const { kind: kindParam = "" } = useParams();
  const kind = decodeURIComponent(kindParam);
  const resource = findClusterConfigResource(kind);
  const navigate = useNavigate();
  const { pushToast } = useToast();
  const [actionsOpen, setActionsOpen] = useState(false);
  const detailPath = clusterConfigurationDetailPath(kind);

  if (!resource) {
    return (
      <div className="ocs-app-page-outer h-full min-h-0 overflow-y-auto">
        <Breadcrumbs
          items={[
            { label: "Home", path: "/" },
            { label: "Cluster Settings", path: "/administration/cluster-settings" },
            { label: "Configuration", path: clusterConfigurationListPath() },
            { label: kind || "Unknown" },
          ]}
        >
          <Alert variant="warning" title="Configuration resource not found" isInline className="pf-v6-u-mt-md">
            This resource was removed from the prototype session or the kind is invalid.{" "}
            <Button variant="link" isInline component={Link} to={clusterConfigurationListPath()}>
              Return to Configuration
            </Button>
          </Alert>
        </Breadcrumbs>
      </div>
    );
  }

  const breadcrumbs = [
    { label: "Home", path: "/" },
    { label: "Cluster Settings", path: "/administration/cluster-settings" },
    { label: "Configuration", path: clusterConfigurationListPath() },
    { label: resource.kind },
  ];

  const handleDelete = () => {
    setActionsOpen(false);
    deleteClusterConfigResource(resource.kind);
    pushToast({
      variant: "info",
      title: `Deleted ${resource.kind} from this prototype session.`,
    });
    navigate(clusterConfigurationListPath());
  };

  return (
    <div className="ocs-app-page-outer h-full min-h-0 overflow-y-auto">
      <Breadcrumbs items={breadcrumbs}>
        <Flex direction={{ default: "column" }} gap={{ default: "gapLg" }}>
          <Flex
            alignItems={{ default: "alignItemsCenter" }}
            justifyContent={{ default: "justifyContentSpaceBetween" }}
            flexWrap={{ default: "wrap" }}
            gap={{ default: "gapMd" }}
          >
            <Flex alignItems={{ default: "alignItemsCenter" }} gap={{ default: "gapSm" }} flexWrap={{ default: "wrap" }}>
              <Label color="blue" isCompact className="ocs-resource-label">
                {resource.kind}
              </Label>
              <Title headingLevel="h1" size="2xl">
                {resource.name}
              </Title>
            </Flex>
            <Flex alignItems={{ default: "alignItemsCenter" }} gap={{ default: "gapSm" }}>
              <Dropdown
                isOpen={actionsOpen}
                onOpenChange={setActionsOpen}
                onSelect={() => setActionsOpen(false)}
                popperProps={{ position: "right" }}
                toggle={(toggleRef) => (
                  <MenuToggle
                    ref={toggleRef}
                    variant="plain"
                    aria-label={`Actions for ${resource.kind}`}
                    onClick={() => setActionsOpen((open) => !open)}
                  >
                    <EllipsisVIcon />
                  </MenuToggle>
                )}
              >
                <DropdownList>
                  <DropdownItem itemId="edit" onClick={() => navigate(detailPath)}>
                    Edit
                  </DropdownItem>
                  <DropdownItem itemId="delete" isDanger onClick={handleDelete}>
                    Delete
                  </DropdownItem>
                </DropdownList>
              </Dropdown>
              <FavoriteButton name={`${resource.kind} · ${resource.name}`} path={detailPath} />
            </Flex>
          </Flex>

          <DescriptionList isCompact>
            <DescriptionListGroup>
              <DescriptionListTerm>Name</DescriptionListTerm>
              <DescriptionListDescription>{resource.name}</DescriptionListDescription>
            </DescriptionListGroup>
            <DescriptionListGroup>
              <DescriptionListTerm>Kind</DescriptionListTerm>
              <DescriptionListDescription>{resource.kind}</DescriptionListDescription>
            </DescriptionListGroup>
            <DescriptionListGroup>
              <DescriptionListTerm>API version</DescriptionListTerm>
              <DescriptionListDescription>{resource.apiVersion}</DescriptionListDescription>
            </DescriptionListGroup>
          </DescriptionList>

          {isLightspeedConfigResource(resource.kind) ? (
            <LightspeedConsoleClusterConfigBody />
          ) : (
            <Content component="p" className="pf-v6-u-color-200">
              Cluster-scoped {resource.kind} configuration. Use Edit YAML for a full manifest in this prototype.
            </Content>
          )}

          <ClusterConfigYaml kind={resource.kind} name={resource.name} apiVersion={resource.apiVersion} />

          <Button
            variant="link"
            isInline
            component="a"
            href={clusterConfigurationApiDocHref(resource)}
            target="_blank"
            rel="noopener noreferrer"
            icon={<ExternalLinkAltIcon />}
            iconPosition="end"
            className="pf-v6-u-pl-0"
          >
            API reference
          </Button>

          <Button variant="link" component={Link} to={clusterConfigurationListPath()} className="pf-v6-u-pl-0">
            Back to Configuration
          </Button>
        </Flex>
      </Breadcrumbs>
    </div>
  );
}