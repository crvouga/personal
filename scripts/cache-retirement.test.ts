import { expect, test } from 'bun:test';
import { deploymentPlan } from './ci/deploy-plan';
import { loadServicesConfig } from '../packages/infra/lib/services';

test('deployment requests cannot reactivate the retired hosting entry', () => {
  expect(() =>
    deploymentPlan(loadServicesConfig(), {
      event: 'repository_dispatch',
      action: 'deploy',
      paths: [],
      sha: 'retirement-fixture',
      serviceId: 'turborepo',
    })
  ).toThrow('Unknown deployable service: turborepo');
});
