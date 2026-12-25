# Security policy

StudyOS is a local single-user application, not a multi-user internet service. Bind the Python server to loopback (`127.0.0.1`); do not publish it directly to the network. The static browser demo does not run the Python server and should not be used for sensitive material.

Never include API keys or personal source documents in public issues, logs, screenshots or pull requests. The optional hosted model provider receives selected source excerpts and user questions when enabled.

For suspected vulnerabilities, use GitHub's private security advisory reporting if available for this repository. Otherwise contact the maintainer privately rather than posting exploit details in an ordinary public issue. Include a minimal reproducible example using synthetic data, affected version and impact.

Security fixes should include a regression test when appropriate.
