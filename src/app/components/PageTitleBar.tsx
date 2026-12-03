import type { ReactNode } from "react";
import { Flex, Title, type TitleProps } from "@patternfly/react-core";
import FavoriteButton from "./FavoriteButton";

type PageTitleBarProps = {
  favoriteName: string;
  favoritePath: string;
  /** Plain string title (wrapped in PatternFly Title). Omit when using `leading`. */
  title?: string;
  titleHeading?: TitleProps["headingLevel"];
  titleId?: string;
  titleSize?: TitleProps["size"];
  /** Custom leading column (e.g. kind label + title). */
  leading?: ReactNode;
  /** Actions before the favorite control; favorite is always rightmost in the bar. */
  actions?: ReactNode;
  className?: string;
};

/**
 * Console-style page header: primary title on the left, actions and favorite on the right.
 */
export default function PageTitleBar({
  title,
  favoriteName,
  favoritePath,
  titleHeading = "h1",
  titleId,
  titleSize = "2xl",
  leading,
  actions,
  className,
}: PageTitleBarProps) {
  return (
    <Flex
      className={["ocs-page-title-bar", className].filter(Boolean).join(" ")}
      alignItems={{ default: "alignItemsCenter" }}
      justifyContent={{ default: "justifyContentSpaceBetween" }}
      flexWrap={{ default: "wrap" }}
      gap={{ default: "gapMd" }}
    >
      {leading ?? (
        <Title headingLevel={titleHeading} size={titleSize} id={titleId}>
          {title}
        </Title>
      )}
      <Flex
        className="ocs-page-title-bar__actions"
        alignItems={{ default: "alignItemsCenter" }}
        gap={{ default: "gapSm" }}
        flexWrap={{ default: "wrap" }}
      >
        {actions}
        <FavoriteButton name={favoriteName} path={favoritePath} />
      </Flex>
    </Flex>
  );
}