import { useRoute } from './router';
import { Layout, SCREENS } from './screens';

export function App() {
  const { name, param } = useRoute();
  const Screen = SCREENS[name];

  return (
    <Layout>
      <div data-route={name}>
        <Screen key={`${name}/${param ?? ''}`} param={param} />
      </div>
    </Layout>
  );
}
