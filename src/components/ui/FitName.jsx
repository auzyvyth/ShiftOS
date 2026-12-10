import React from 'react';
import useFitText from '../../hooks/useFitText';

// A heading that fits its name (useFitText): one word on one line, shrunk to fit; several words wrap
// at spaces, at most `maxLines` lines. Its CSS must not say `overflow-wrap: anywhere`.
export default function FitName({ as: Tag = 'h1', text, maxLines = 2, min = 18, children, ...rest }) {
  const ref = useFitText(text, { maxLines, min });
  return <Tag ref={ref} {...rest}>{children}</Tag>;
}
