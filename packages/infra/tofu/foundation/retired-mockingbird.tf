# Hand off crvouga/mockingbird completely so this personal platform no longer
# manages its repository settings, collaborators, labels, branch protection, or
# Actions secrets. Every removed block uses destroy = false so nothing on GitHub
# is deleted or altered.
moved {
  from = github_repository.application["mockingbird"]
  to   = github_repository.handed_off_mockingbird
}

removed {
  from = github_repository.handed_off_mockingbird
  lifecycle {
    destroy = false
  }
}

moved {
  from = github_branch_default.application["mockingbird"]
  to   = github_branch_default.handed_off_mockingbird
}

removed {
  from = github_branch_default.handed_off_mockingbird
  lifecycle {
    destroy = false
  }
}

moved {
  from = github_actions_repository_permissions.application["mockingbird"]
  to   = github_actions_repository_permissions.handed_off_mockingbird
}

removed {
  from = github_actions_repository_permissions.handed_off_mockingbird
  lifecycle {
    destroy = false
  }
}

moved {
  from = github_workflow_repository_permissions.application["mockingbird"]
  to   = github_workflow_repository_permissions.handed_off_mockingbird
}

removed {
  from = github_workflow_repository_permissions.handed_off_mockingbird
  lifecycle {
    destroy = false
  }
}

moved {
  from = github_repository_vulnerability_alerts.application["mockingbird"]
  to   = github_repository_vulnerability_alerts.handed_off_mockingbird
}

removed {
  from = github_repository_vulnerability_alerts.handed_off_mockingbird
  lifecycle {
    destroy = false
  }
}

moved {
  from = github_repository_dependabot_security_updates.application["mockingbird"]
  to   = github_repository_dependabot_security_updates.handed_off_mockingbird
}

removed {
  from = github_repository_dependabot_security_updates.handed_off_mockingbird
  lifecycle {
    destroy = false
  }
}

moved {
  from = github_repository_collaborators.application["mockingbird"]
  to   = github_repository_collaborators.handed_off_mockingbird
}

removed {
  from = github_repository_collaborators.handed_off_mockingbird
  lifecycle {
    destroy = false
  }
}

moved {
  from = github_issue_labels.application["mockingbird"]
  to   = github_issue_labels.handed_off_mockingbird
}

removed {
  from = github_issue_labels.handed_off_mockingbird
  lifecycle {
    destroy = false
  }
}

moved {
  from = github_repository_ruleset.application_default_branch["mockingbird"]
  to   = github_repository_ruleset.handed_off_mockingbird
}

removed {
  from = github_repository_ruleset.handed_off_mockingbird
  lifecycle {
    destroy = false
  }
}

moved {
  from = github_actions_secret.repository["mockingbird:GENEBYGENE_CLIENT_ID"]
  to   = github_actions_secret.handed_off_mockingbird["GENEBYGENE_CLIENT_ID"]
}

moved {
  from = github_actions_secret.repository["mockingbird:GENEBYGENE_CLIENT_SECRET"]
  to   = github_actions_secret.handed_off_mockingbird["GENEBYGENE_CLIENT_SECRET"]
}

moved {
  from = github_actions_secret.repository["mockingbird:JUNCTION_API_KEY"]
  to   = github_actions_secret.handed_off_mockingbird["JUNCTION_API_KEY"]
}

moved {
  from = github_actions_secret.repository["mockingbird:PADDLE_API_KEY"]
  to   = github_actions_secret.handed_off_mockingbird["PADDLE_API_KEY"]
}

moved {
  from = github_actions_secret.repository["mockingbird:STRIPE_SECRET_KEY"]
  to   = github_actions_secret.handed_off_mockingbird["STRIPE_SECRET_KEY"]
}

removed {
  from = github_actions_secret.handed_off_mockingbird
  lifecycle {
    destroy = false
  }
}
